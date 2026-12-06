import crypto from "node:crypto";
import { getStore } from "@netlify/blobs";
import {
  WITHDRAWALS_STORE,
  buildDeclarationText,
  buildWithdrawalKey,
  jsonResponse,
  readEnv,
} from "./_withdrawals.mjs";

const ALLOWED_ORIGINS = [
  "https://vaso-shop.netlify.app",
  "https://mrklm.github.io",
  "http://localhost:5173",
  "http://127.0.0.1:5173",
];
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function buildAllowedOrigins(requestOrigin) {
  const allowedOrigins = new Set(ALLOWED_ORIGINS);
  [readEnv("URL"), readEnv("DEPLOY_URL"), readEnv("DEPLOY_PRIME_URL"), readEnv("SHOP_ALLOWED_ORIGINS")]
    .filter(Boolean)
    .flatMap((value) => value.split(","))
    .map((value) => value.trim())
    .filter(Boolean)
    .forEach((origin) => allowedOrigins.add(origin));
  allowedOrigins.add(requestOrigin);
  return allowedOrigins;
}

function buildCorsHeaders(origin, allowedOrigins) {
  return {
    "Access-Control-Allow-Origin":
      origin && allowedOrigins.has(origin) ? origin : "https://vaso-shop.netlify.app",
    "Access-Control-Allow-Headers": "Content-Type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    Vary: "Origin",
  };
}

function cleanText(value, maxLength) {
  return `${value ?? ""}`
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .replace(/[ \t]+/g, " ")
    .trim()
    .slice(0, maxLength);
}

function normalizeWithdrawal(payload) {
  return {
    firstName: cleanText(payload.firstName, 120),
    lastName: cleanText(payload.lastName, 120),
    orderRef: cleanText(payload.orderRef, 80),
    orderEmail: cleanText(payload.orderEmail, 160).toLowerCase(),
    orderDate: cleanText(payload.orderDate, 40),
    receivedDate: cleanText(payload.receivedDate, 40),
    items: cleanText(payload.items, 500),
    message: cleanText(payload.message, 1000),
    ackEmail: cleanText(payload.ackEmail, 160).toLowerCase(),
  };
}

function validateWithdrawal(withdrawal) {
  if (!withdrawal.lastName || !withdrawal.firstName) {
    return "Merci d'indiquer votre nom et votre prénom.";
  }

  if (!withdrawal.orderRef && !withdrawal.orderEmail) {
    return "Merci d'indiquer la référence de commande ou l'adresse e-mail utilisée pour la commande.";
  }

  if (withdrawal.orderEmail && !EMAIL_PATTERN.test(withdrawal.orderEmail)) {
    return "L'adresse e-mail utilisée pour la commande n'est pas valide.";
  }

  if (!EMAIL_PATTERN.test(withdrawal.ackEmail)) {
    return "Merci d'indiquer une adresse e-mail valide pour recevoir l'accusé de réception.";
  }

  return null;
}

// Rapproche la déclaration d'une commande enregistrée, pour l'atelier uniquement :
// le résultat n'est jamais renvoyé au visiteur afin de ne pas révéler l'existence d'une commande.
async function findMatchingOrderRef(store, withdrawal) {
  try {
    const { blobs } = await store.list({ prefix: "orders/" });
    const wantedRef = withdrawal.orderRef.toUpperCase();
    for (const blob of blobs) {
      const order = await store.get(blob.key, { type: "json" });
      if (!order || typeof order !== "object") {
        continue;
      }

      const orderRef = `${order.orderRef ?? ""}`.toUpperCase();
      const orderEmail = `${order.customerEmail ?? ""}`.toLowerCase();
      if ((wantedRef && orderRef === wantedRef) || (!wantedRef && orderEmail === withdrawal.orderEmail)) {
        return order.orderRef;
      }
    }
  } catch (error) {
    console.error(
      `[submit-withdrawal] recherche de commande impossible ${
        error instanceof Error ? error.message : "erreur inattendue"
      }`,
    );
  }

  return null;
}

async function notifyDiscord(withdrawal, declarationText) {
  const webhookUrl = readEnv("DISCORD_WEBHOOK_URL")?.trim();
  if (!webhookUrl) {
    return;
  }

  const header = [
    "**Nouvelle demande de rétractation**",
    `Commande rapprochée : ${withdrawal.matchedOrderRef ?? "aucune (à vérifier)"}`,
    "Accusé de réception à envoyer depuis VASO-Admin.",
    "",
  ].join("\n");

  const response = await fetch(webhookUrl, {
    method: "POST",
    headers: { "Content-Type": "application/json; charset=utf-8" },
    body: JSON.stringify({
      username: "Commandes Vaso Shop",
      content: `${header}${declarationText}`.slice(0, 1900),
      allowed_mentions: { parse: [] },
    }),
  });

  if (!response.ok) {
    throw new Error(`Discord a refusé la notification (${response.status})`);
  }
}

export default async (request) => {
  const requestOrigin = new URL(request.url).origin;
  const origin = request.headers.get("origin");
  const allowedOrigins = buildAllowedOrigins(requestOrigin);
  const corsHeaders = buildCorsHeaders(origin, allowedOrigins);

  if (request.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: corsHeaders });
  }

  if (request.method !== "POST") {
    return jsonResponse({ error: "Méthode non autorisée." }, 405, corsHeaders);
  }

  if (!origin || !allowedOrigins.has(origin)) {
    return jsonResponse({ error: "Origine non autorisée." }, 403, corsHeaders);
  }

  const payload = await request.json().catch(() => null);
  if (!payload || typeof payload !== "object") {
    return jsonResponse({ error: "La déclaration n'a pas pu être lue." }, 400, corsHeaders);
  }

  // Champ invisible pour les humains : s'il est rempli, c'est un robot. On répond comme si tout allait bien.
  if (cleanText(payload.website, 200)) {
    return jsonResponse({ ok: true }, 200, corsHeaders);
  }

  const withdrawal = normalizeWithdrawal(payload);
  const validationError = validateWithdrawal(withdrawal);
  if (validationError) {
    return jsonResponse({ error: validationError }, 400, corsHeaders);
  }

  withdrawal.withdrawalId = `RET-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
  withdrawal.submittedAt = new Date().toISOString();

  try {
    const store = getStore(WITHDRAWALS_STORE);
    withdrawal.matchedOrderRef = await findMatchingOrderRef(store, withdrawal);
    const declarationText = buildDeclarationText(withdrawal);
    const record = {
      schema: "vaso-withdrawal-v1",
      ...withdrawal,
      declarationText,
      status: "received",
      ackSentAt: null,
    };

    await store.setJSON(buildWithdrawalKey(withdrawal.submittedAt, withdrawal.withdrawalId), record, {
      metadata: {
        withdrawalId: withdrawal.withdrawalId,
        submittedAt: withdrawal.submittedAt,
        status: "received",
      },
    });

    try {
      await notifyDiscord(withdrawal, declarationText);
    } catch (error) {
      console.error(
        `[submit-withdrawal] notification Discord impossible ${
          error instanceof Error ? error.message : "erreur inattendue"
        }`,
      );
    }

    return jsonResponse(
      {
        ok: true,
        withdrawalId: withdrawal.withdrawalId,
        submittedAt: withdrawal.submittedAt,
        declarationText,
      },
      200,
      corsHeaders,
    );
  } catch (error) {
    console.error(
      `[submit-withdrawal] enregistrement impossible ${
        error instanceof Error ? error.message : "erreur inattendue"
      }`,
    );
    return jsonResponse(
      {
        error:
          "Votre déclaration n'a pas pu être enregistrée. Merci de réessayer ou de l'envoyer par e-mail à ateliervaso@gmail.com.",
      },
      500,
      corsHeaders,
    );
  }
};

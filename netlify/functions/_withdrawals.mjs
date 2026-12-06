import crypto from "node:crypto";

export const WITHDRAWALS_STORE = "vaso-orders";
export const WITHDRAWALS_PREFIX = "withdrawals/";

export function readEnv(name) {
  if (globalThis.Netlify?.env?.get) {
    const value = globalThis.Netlify.env.get(name);
    if (typeof value === "string" && value.length > 0) {
      return value;
    }
  }

  return process.env[name];
}

export function jsonResponse(body, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      ...extraHeaders,
    },
  });
}

function secureCompare(left, right) {
  const leftDigest = crypto.createHash("sha256").update(left, "utf8").digest();
  const rightDigest = crypto.createHash("sha256").update(right, "utf8").digest();
  return crypto.timingSafeEqual(leftDigest, rightDigest);
}

// Même contrôle que list-orders : jeton ADMIN_ORDERS_TOKEN transmis uniquement par en-tête.
export function checkAdminToken(request) {
  const configuredToken = readEnv("ADMIN_ORDERS_TOKEN")?.trim();
  if (!configuredToken) {
    return { ok: false, missingConfig: true };
  }

  const headerValue = request.headers.get("x-admin-orders-token")?.trim();
  const authorizationHeader = request.headers.get("authorization")?.trim();
  const bearerValue = authorizationHeader?.toLowerCase().startsWith("bearer ")
    ? authorizationHeader.slice("bearer ".length).trim()
    : "";
  const candidateToken = headerValue || bearerValue;

  if (!candidateToken || !secureCompare(candidateToken, configuredToken)) {
    return { ok: false, missingConfig: false };
  }

  return { ok: true, missingConfig: false };
}

export function buildWithdrawalKey(submittedAt, withdrawalId) {
  return `${WITHDRAWALS_PREFIX}${submittedAt}-${withdrawalId}.json`;
}

export function formatParisDateTime(isoDate) {
  const parsedDate = new Date(isoDate);
  if (Number.isNaN(parsedDate.getTime())) {
    return "";
  }

  return new Intl.DateTimeFormat("fr-FR", {
    dateStyle: "long",
    timeStyle: "medium",
    timeZone: "Europe/Paris",
  }).format(parsedDate);
}

// Texte de la déclaration repris à l'identique à l'écran, sur Discord et dans l'accusé de réception.
export function buildDeclarationText(withdrawal) {
  const lines = [
    "Déclaration de rétractation",
    "",
    "À l'attention de Clément Morel EI – Atelier VASO, 8 La Musse, 35610 Sougeal, ateliervaso@gmail.com",
    "",
    "Je vous notifie par la présente ma rétractation du contrat portant sur la vente du bien ci-dessous.",
    "",
    `Nom et prénom : ${withdrawal.lastName} ${withdrawal.firstName}`,
    `Référence de commande : ${withdrawal.orderRef || "non renseignée"}`,
    `E-mail utilisé pour la commande : ${withdrawal.orderEmail || "non renseigné"}`,
    `Date de commande : ${withdrawal.orderDate || "non renseignée"}`,
    `Date de réception : ${withdrawal.receivedDate || "non renseignée"}`,
    `Article(s) concerné(s) : ${withdrawal.items || "toute la commande"}`,
  ];

  if (withdrawal.message) {
    lines.push(`Message : ${withdrawal.message}`);
  }

  lines.push(
    `E-mail pour l'accusé de réception : ${withdrawal.ackEmail}`,
    "",
    `Déclaration envoyée le ${formatParisDateTime(withdrawal.submittedAt)} (heure de Paris).`,
    `Identifiant de la déclaration : ${withdrawal.withdrawalId}`,
  );

  return lines.join("\n");
}

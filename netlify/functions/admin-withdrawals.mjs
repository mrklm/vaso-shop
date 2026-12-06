import { getStore } from "@netlify/blobs";
import {
  WITHDRAWALS_PREFIX,
  WITHDRAWALS_STORE,
  checkAdminToken,
  jsonResponse,
} from "./_withdrawals.mjs";

// GET  : liste des déclarations de rétractation (VASO-Admin).
// POST : { withdrawalId, ackSent: true|false } marque l'accusé de réception comme envoyé (ou annule).
export default async (request) => {
  if (request.method !== "GET" && request.method !== "POST") {
    return jsonResponse({ error: "Méthode non autorisée." }, 405);
  }

  const authState = checkAdminToken(request);
  if (!authState.ok) {
    return authState.missingConfig
      ? jsonResponse({ error: "ADMIN_ORDERS_TOKEN doit être configuré dans Netlify." }, 503)
      : jsonResponse({ error: "Accès non autorisé." }, 401);
  }

  const store = getStore(WITHDRAWALS_STORE);
  const { blobs } = await store.list({ prefix: WITHDRAWALS_PREFIX });

  if (request.method === "GET") {
    const withdrawals = (
      await Promise.all(blobs.map((blob) => store.get(blob.key, { type: "json" })))
    )
      .filter((entry) => entry && typeof entry === "object")
      .sort((left, right) => `${right.submittedAt ?? ""}`.localeCompare(`${left.submittedAt ?? ""}`));

    return jsonResponse({ withdrawals, total: withdrawals.length });
  }

  const payload = await request.json().catch(() => null);
  const withdrawalId = `${payload?.withdrawalId ?? ""}`.trim();
  if (!withdrawalId) {
    return jsonResponse({ error: "withdrawalId est requis." }, 400);
  }

  const blob = blobs.find((entry) => entry.key.endsWith(`-${withdrawalId}.json`));
  if (!blob) {
    return jsonResponse({ error: "Déclaration introuvable." }, 404);
  }

  const record = await store.get(blob.key, { type: "json" });
  const ackSent = payload.ackSent !== false;
  const updatedRecord = {
    ...record,
    status: ackSent ? "ack_sent" : "received",
    ackSentAt: ackSent ? new Date().toISOString() : null,
  };

  await store.setJSON(blob.key, updatedRecord, {
    metadata: {
      withdrawalId: updatedRecord.withdrawalId,
      submittedAt: updatedRecord.submittedAt,
      status: updatedRecord.status,
    },
  });

  return jsonResponse({ ok: true, withdrawal: updatedRecord });
};

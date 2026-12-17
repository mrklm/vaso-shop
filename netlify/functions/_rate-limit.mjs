import crypto from "node:crypto";
import { getStore } from "@netlify/blobs";

const RATE_LIMIT_STORE = "vaso-rate-limit";
const CLEANUP_PROBABILITY = 0.05;

export function getClientIp(request, context) {
  return (
    context?.ip ||
    request.headers.get("x-nf-client-connection-ip") ||
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    ""
  );
}

// Supprime de temps en temps les compteurs des fenêtres terminées, pour que le stockage ne grossisse pas.
async function cleanupOldWindows(store, scope, currentWindow) {
  const { blobs } = await store.list({ prefix: `${scope}/` });
  await Promise.all(
    blobs
      .filter((blob) => Number.parseInt(blob.key.split("/")[1], 10) < currentWindow)
      .map((blob) => store.delete(blob.key)),
  );
}

// Compte les requêtes d'une même adresse IP sur une fenêtre fixe. L'adresse n'est jamais stockée en
// clair : seule une empreinte tronquée sert de clé. En cas de panne du stockage, la requête passe.
export async function isRateLimited({ request, context, scope, limit, windowSeconds }) {
  const ip = getClientIp(request, context);
  if (!ip) {
    return false;
  }

  const currentWindow = Math.floor(Date.now() / 1000 / windowSeconds);
  const ipHash = crypto.createHash("sha256").update(`${scope}:${ip}`, "utf8").digest("hex").slice(0, 32);
  const key = `${scope}/${currentWindow}/${ipHash}`;

  try {
    const store = getStore(RATE_LIMIT_STORE);
    const current = await store.get(key, { type: "json" });
    const count = (Number(current?.count) || 0) + 1;
    if (count > limit) {
      return true;
    }

    await store.setJSON(key, { count });
    if (Math.random() < CLEANUP_PROBABILITY) {
      await cleanupOldWindows(store, scope, currentWindow);
    }
  } catch (error) {
    console.error(
      `[rate-limit] compteur indisponible ${error instanceof Error ? error.message : "erreur inattendue"}`,
    );
  }

  return false;
}

import { readFile } from "node:fs/promises";

const CONFIG_FILE_URL = new URL("../../public/config/shop-config.json", import.meta.url);
const DEFAULT_PUBLIC_SITE_URL = "https://mrklm.github.io/vaso-shop/";
const LIVE_CONFIG_TIMEOUT_MS = 3000;
const DEFAULT_SHIPPING_UNSUPPORTED_MESSAGE =
  "Nous contacter avant commande pour organiser la livraison vers ce pays.";
const DEFAULT_STATUS_LABELS = {
  open: "Boutique ouverte",
  slowed: "Boutique ralentie",
  holiday: "Vacances",
  closed: "Fermeture temporaire",
};
const DEFAULT_SHIPPING_LABELS = {
  relay: "Point relais",
  home: "Livraison à domicile",
  pickup: "Retrait à l'Atelier Vaso",
};

function isRecord(value) {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function normalizeString(value, fallback = "") {
  return typeof value === "string" ? value : fallback;
}

function normalizeBoolean(value, fallback) {
  return typeof value === "boolean" ? value : fallback;
}

function normalizeNumber(value, fallback = 0) {
  const numericValue =
    typeof value === "number"
      ? value
      : typeof value === "string"
        ? Number.parseInt(value, 10)
        : Number.NaN;
  return Number.isFinite(numericValue) ? numericValue : fallback;
}

function normalizeStatusState(value) {
  if (value === "open" || value === "slowed" || value === "holiday" || value === "closed") {
    return value;
  }

  return "open";
}

function normalizeShippingOption(value) {
  if (!isRecord(value)) {
    return null;
  }

  const id = normalizeString(value.id).trim();
  if (id !== "relay" && id !== "home" && id !== "pickup") {
    return null;
  }

  return {
    id,
    label: normalizeString(value.label).trim() || DEFAULT_SHIPPING_LABELS[id],
    provider: normalizeString(value.provider).trim(),
    priceCents: Math.max(0, normalizeNumber(value.priceCents, 0)),
  };
}

function normalizeShippingCountry(value) {
  if (!isRecord(value)) {
    return null;
  }

  const country = normalizeString(value.country).trim();
  if (!country) {
    return null;
  }

  const options = Array.isArray(value.options)
    ? value.options
        .map((option) => normalizeShippingOption(option))
        .filter(Boolean)
    : [];

  return {
    country,
    options,
  };
}

function normalizeShopConfig(rawValue) {
  const rawConfig = isRecord(rawValue) ? rawValue : {};
  const rawPricing = isRecord(rawConfig.pricing) ? rawConfig.pricing : {};
  const rawStatus = isRecord(rawConfig.shopStatus) ? rawConfig.shopStatus : {};
  const rawShipping = isRecord(rawConfig.shipping) ? rawConfig.shipping : {};
  const rawPrices = isRecord(rawPricing.pricesCents) ? rawPricing.pricesCents : {};
  const statusState = normalizeStatusState(rawStatus.state);
  const fallbackPriceCents = Math.max(
    0,
    normalizeNumber(rawPrices.M ?? rawPrices.S ?? rawPrices.L, 0),
  );

  return {
    pricing: {
      priceCents: Math.max(0, normalizeNumber(rawPricing.priceCents, fallbackPriceCents)),
    },
    shopStatus: {
      state: statusState,
      label: normalizeString(rawStatus.label).trim() || DEFAULT_STATUS_LABELS[statusState],
      message: normalizeString(rawStatus.message).trim(),
      allowCheckout: normalizeBoolean(rawStatus.allowCheckout, statusState === "open" || statusState === "slowed"),
    },
    shipping: {
      suspendRelay: normalizeBoolean(rawShipping.suspendRelay, false),
      suspendHomeDelivery: normalizeBoolean(rawShipping.suspendHomeDelivery, false),
      unsupportedMessage:
        normalizeString(rawShipping.unsupportedMessage).trim() || DEFAULT_SHIPPING_UNSUPPORTED_MESSAGE,
      countries: Array.isArray(rawShipping.countries)
        ? rawShipping.countries
            .map((country) => normalizeShippingCountry(country))
            .filter(Boolean)
        : [],
    },
  };
}

function readEnv(name) {
  if (globalThis.Netlify?.env?.get) {
    const value = globalThis.Netlify.env.get(name);
    if (typeof value === "string" && value.length > 0) {
      return value;
    }
  }

  return process.env[name];
}

function getLiveConfigUrl() {
  const configuredUrl = readEnv("SHOP_CONFIG_URL")?.trim();
  if (configuredUrl) {
    return configuredUrl;
  }

  const siteUrl = (readEnv("SHOP_PUBLIC_SITE_URL")?.trim() || DEFAULT_PUBLIC_SITE_URL).replace(/\/?$/, "/");
  return new URL("config/shop-config.json", siteUrl).toString();
}

async function readLiveShopConfig() {
  const response = await fetch(getLiveConfigUrl(), {
    headers: { Accept: "application/json" },
    signal: AbortSignal.timeout(LIVE_CONFIG_TIMEOUT_MS),
  });
  if (!response.ok) {
    throw new Error(`HTTP ${response.status}`);
  }

  const rawConfig = await response.json();
  if (!isRecord(rawConfig) || !isRecord(rawConfig.pricing)) {
    throw new Error("configuration distante invalide");
  }

  return rawConfig;
}

async function readBundledShopConfig() {
  const fileContents = await readFile(CONFIG_FILE_URL, "utf8");
  return JSON.parse(fileContents);
}

// La configuration publiée par VASO-Admin (GitHub Pages) fait foi : elle est lue en direct pour que
// prix, livraison et statut s'appliquent sans redéploiement Netlify. La copie embarquée au dernier
// déploiement sert de secours si le site public est injoignable.
export async function readShopConfig() {
  try {
    return normalizeShopConfig(await readLiveShopConfig());
  } catch (error) {
    console.warn(
      `[shop-config] configuration en direct indisponible, utilisation de la copie déployée : ${
        error instanceof Error ? error.message : "erreur inattendue"
      }`,
    );
    return normalizeShopConfig(await readBundledShopConfig());
  }
}

export function getConfiguredProductPriceCents(config) {
  return Math.max(0, config.pricing.priceCents);
}

export function getEffectiveShippingPriceCents(config, productPriceCents, shippingPriceCents) {
  return Math.max(0, shippingPriceCents);
}

export function getConfiguredShippingOption(config, country, modeId) {
  const normalizedCountry = `${country ?? ""}`.trim();
  const normalizedModeId = `${modeId ?? ""}`.trim();
  if (normalizedModeId === "relay" && config.shipping.suspendRelay) {
    throw new Error("La livraison en point relais est momentanement suspendue.");
  }

  if (normalizedModeId === "home" && config.shipping.suspendHomeDelivery) {
    throw new Error("La livraison a domicile est momentanement suspendue.");
  }

  const countryConfig = config.shipping.countries.find((entry) => entry.country === normalizedCountry);
  if (!countryConfig) {
    throw new Error(config.shipping.unsupportedMessage);
  }

  const option = countryConfig.options.find((entry) => entry.id === normalizedModeId);
  if (!option) {
    throw new Error("Le mode de livraison sélectionné n'est pas disponible pour ce pays.");
  }

  return option;
}

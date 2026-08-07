import type {
  OpenRouterConfig,
  OpenRouterEnvironment,
  OpenRouterConfigResult,
  OpenRouterRequestConfig,
} from "./types";

if (typeof window !== "undefined") {
  throw new Error("OpenRouter configuration is server-only.");
}

const DEFAULT_APP_NAME = "NexoraTech";
const DEFAULT_TIMEOUT_MS = 30_000;
const DEFAULT_MAX_OUTPUT_TOKENS = 1_800;
const DEFAULT_DAILY_REQUEST_LIMIT = 5;

const MODEL_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._:/-]{0,199}$/;

function optionalValue(value: string | undefined) {
  const normalized = value?.trim();
  return normalized ? normalized : null;
}

function boundedInteger(
  value: string | undefined,
  fallback: number,
  minimum: number,
  maximum: number,
) {
  if (value === undefined || value.trim() === "") return fallback;
  if (!/^\d+$/.test(value.trim())) return null;
  const parsed = Number(value);
  return Number.isSafeInteger(parsed) && parsed >= minimum && parsed <= maximum
    ? parsed
    : null;
}

function validHttpsUrl(value: string | null) {
  if (!value) return true;
  if (value.length > 2_048) return false;
  try {
    const url = new URL(value);
    return (
      url.protocol === "https:" &&
      !url.username &&
      !url.password &&
      !url.hash
    );
  } catch {
    return false;
  }
}

export function loadOpenRouterConfig(
  environment: OpenRouterEnvironment = process.env,
): OpenRouterConfigResult {
  const apiKey = optionalValue(environment.OPENROUTER_API_KEY);
  if (!apiKey) return { ok: false, error: { code: "missing_api_key" } };

  const primaryModel = optionalValue(environment.OPENROUTER_PRIMARY_MODEL);
  const fallbackModel = optionalValue(environment.OPENROUTER_FALLBACK_MODEL);
  const siteUrl = optionalValue(environment.OPENROUTER_SITE_URL);
  const appName = optionalValue(environment.OPENROUTER_APP_NAME) ?? DEFAULT_APP_NAME;
  const timeoutMs = boundedInteger(
    environment.OPENROUTER_TIMEOUT_MS,
    DEFAULT_TIMEOUT_MS,
    1_000,
    60_000,
  );
  const maxOutputTokens = boundedInteger(
    environment.OPENROUTER_MAX_OUTPUT_TOKENS,
    DEFAULT_MAX_OUTPUT_TOKENS,
    256,
    4_096,
  );
  const dailyRequestLimit = boundedInteger(
    environment.OPENROUTER_DAILY_REQUEST_LIMIT,
    DEFAULT_DAILY_REQUEST_LIMIT,
    1,
    100,
  );

  if (
    apiKey.length > 4_096 ||
    (primaryModel && !MODEL_PATTERN.test(primaryModel)) ||
    (fallbackModel && !MODEL_PATTERN.test(fallbackModel)) ||
    (primaryModel && fallbackModel === primaryModel) ||
    !validHttpsUrl(siteUrl) ||
    appName.length > 80 ||
    timeoutMs === null ||
    maxOutputTokens === null ||
    dailyRequestLimit === null
  ) {
    return { ok: false, error: { code: "invalid_configuration" } };
  }

  return {
    ok: true,
    value: {
      apiKey,
      primaryModel,
      fallbackModel,
      siteUrl,
      appName,
      timeoutMs,
      maxOutputTokens,
      dailyRequestLimit,
    },
  };
}

export function requireOpenRouterRequestConfig(
  config: OpenRouterConfig,
): OpenRouterConfigResult<OpenRouterRequestConfig> {
  if (!config.primaryModel) {
    return { ok: false, error: { code: "missing_primary_model" } };
  }
  return {
    ok: true,
    value: { ...config, primaryModel: config.primaryModel },
  };
}

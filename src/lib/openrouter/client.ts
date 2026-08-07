import { loadOpenRouterConfig, requireOpenRouterRequestConfig } from "./config";
import type {
  OpenRouterErrorCode,
  OpenRouterEnvironment,
  OpenRouterGenerationRequest,
  OpenRouterGenerationResult,
  OpenRouterRequestConfig,
  OpenRouterUsage,
} from "./types";
import {
  briefingJsonSchema,
  OPENROUTER_MAX_PROVIDER_BODY_BYTES,
  OPENROUTER_MAX_STRUCTURED_OUTPUT_CHARS,
  parseBriefingGenerationOutput,
  validateGenerationRequest,
} from "./validation";

if (typeof window !== "undefined") {
  throw new Error("OpenRouter access is server-only.");
}

const OPENROUTER_ENDPOINT = "https://openrouter.ai/api/v1/chat/completions";

type ClientDependencies = {
  fetchImpl?: typeof fetch;
  environment?: OpenRouterEnvironment;
};

type AttemptFailure = {
  code: OpenRouterErrorCode;
  retryable: boolean;
  permitsFallback: boolean;
};

type AttemptResult =
  | { ok: true; value: NonNullable<Extract<OpenRouterGenerationResult, { ok: true }>> }
  | { ok: false; error: AttemptFailure };

function failure(
  code: OpenRouterErrorCode,
  retryable: boolean,
  permitsFallback = false,
): AttemptFailure {
  return { code, retryable, permitsFallback };
}

function sanitizedFailure(error: AttemptFailure) {
  return { code: error.code, retryable: error.retryable };
}

function safeTokenCount(value: unknown) {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0
    ? value
    : null;
}

function safeReportedCost(value: unknown) {
  return typeof value === "number" && Number.isFinite(value) && value >= 0 && value <= 1_000_000
    ? value
    : null;
}

function usage(value: unknown): OpenRouterUsage | null {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return null;
  const source = value as Record<string, unknown>;
  const parsed = {
    promptTokens: safeTokenCount(source.prompt_tokens),
    completionTokens: safeTokenCount(source.completion_tokens),
    totalTokens: safeTokenCount(source.total_tokens),
    reportedCostUsd: safeReportedCost(source.cost),
  };
  return Object.values(parsed).some((entry) => entry !== null) ? parsed : null;
}

function providerBody(config: OpenRouterRequestConfig, model: string, request: OpenRouterGenerationRequest) {
  return {
    model,
    max_tokens: config.maxOutputTokens,
    messages: [
      { role: "system", content: request.systemPrompt },
      { role: "user", content: request.userPrompt },
    ],
    response_format: {
      type: "json_schema",
      json_schema: {
        name: "nexoratech_daily_briefing_draft",
        strict: true,
        schema: briefingJsonSchema,
      },
    },
  };
}

async function readBoundedResponseBody(response: Response) {
  const declaredLength = response.headers.get("content-length");
  if (declaredLength && /^\d+$/.test(declaredLength)) {
    const parsedLength = Number(declaredLength);
    if (
      !Number.isSafeInteger(parsedLength) ||
      parsedLength > OPENROUTER_MAX_PROVIDER_BODY_BYTES
    ) {
      await response.body?.cancel();
      return null;
    }
  }

  if (!response.body) return "";

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let byteLength = 0;
  let text = "";

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      byteLength += value.byteLength;
      if (byteLength > OPENROUTER_MAX_PROVIDER_BODY_BYTES) {
        await reader.cancel();
        return null;
      }
      text += decoder.decode(value, { stream: true });
    }
    return text + decoder.decode();
  } finally {
    reader.releaseLock();
  }
}

async function attempt(
  fetchImpl: typeof fetch,
  config: OpenRouterRequestConfig,
  model: string,
  request: OpenRouterGenerationRequest,
): Promise<AttemptResult> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), config.timeoutMs);
  try {
    const headers = new Headers({
      Authorization: `Bearer ${config.apiKey}`,
      "Content-Type": "application/json",
    });
    if (config.siteUrl) headers.set("HTTP-Referer", config.siteUrl);
    if (config.appName) headers.set("X-Title", config.appName);

    const response = await fetchImpl(OPENROUTER_ENDPOINT, {
      method: "POST",
      headers,
      body: JSON.stringify(providerBody(config, model, request)),
      signal: controller.signal,
      cache: "no-store",
    });

    if (!response.ok) {
      if (response.status === 401 || response.status === 403) {
        return { ok: false, error: failure("authentication_failed", false) };
      }
      if (response.status === 429) {
        return { ok: false, error: failure("rate_limited", true, true) };
      }
      if (response.status >= 500) {
        return { ok: false, error: failure("provider_unavailable", true, true) };
      }
      return { ok: false, error: failure("request_rejected", false) };
    }

    const text = await readBoundedResponseBody(response);
    if (text === null) {
      return { ok: false, error: failure("invalid_response", false) };
    }

    let envelope: unknown;
    try {
      envelope = JSON.parse(text);
    } catch {
      return { ok: false, error: failure("invalid_response", false) };
    }
    if (typeof envelope !== "object" || envelope === null || Array.isArray(envelope)) {
      return { ok: false, error: failure("invalid_response", false) };
    }
    const provider = envelope as Record<string, unknown>;
    const choices = provider.choices;
    if (!Array.isArray(choices) || choices.length !== 1) {
      return { ok: false, error: failure("invalid_response", false) };
    }
    const choice = choices[0];
    if (typeof choice !== "object" || choice === null || Array.isArray(choice)) {
      return { ok: false, error: failure("invalid_response", false) };
    }
    const message = (choice as Record<string, unknown>).message;
    if (typeof message !== "object" || message === null || Array.isArray(message)) {
      return { ok: false, error: failure("invalid_response", false) };
    }
    const content = (message as Record<string, unknown>).content;
    if (
      typeof content !== "string" ||
      content.length === 0 ||
      content.length > OPENROUTER_MAX_STRUCTURED_OUTPUT_CHARS
    ) {
      return { ok: false, error: failure("invalid_response", false) };
    }
    let structured: unknown;
    try {
      structured = JSON.parse(content);
    } catch {
      return { ok: false, error: failure("invalid_response", false) };
    }
    const value = parseBriefingGenerationOutput(structured);
    if (!value) return { ok: false, error: failure("invalid_response", false) };

    return {
      ok: true,
      value: {
        ok: true,
        value,
        model,
        usage: usage(provider.usage),
        attempts: 1,
        fallbackUsed: false,
      },
    };
  } catch (error) {
    if (controller.signal.aborted || (error instanceof DOMException && error.name === "AbortError")) {
      return { ok: false, error: failure("timeout", true, true) };
    }
    return { ok: false, error: failure("network_error", true) };
  } finally {
    clearTimeout(timeout);
  }
}

export async function generateBriefingDraft(
  request: OpenRouterGenerationRequest,
  dependencies: ClientDependencies = {},
): Promise<OpenRouterGenerationResult> {
  if (!validateGenerationRequest(request)) {
    return { ok: false, error: { code: "invalid_request", retryable: false }, attempts: 0 };
  }
  const loaded = loadOpenRouterConfig(dependencies.environment);
  if (!loaded.ok) {
    return { ok: false, error: { ...loaded.error, retryable: false }, attempts: 0 };
  }
  const required = requireOpenRouterRequestConfig(loaded.value);
  if (!required.ok) {
    return { ok: false, error: { ...required.error, retryable: false }, attempts: 0 };
  }

  const fetchImpl = dependencies.fetchImpl ?? fetch;
  const primary = await attempt(fetchImpl, required.value, required.value.primaryModel, request);
  if (primary.ok) return primary.value;

  const fallbackModel = required.value.fallbackModel;
  if (!primary.error.permitsFallback || !fallbackModel) {
    return { ok: false, error: sanitizedFailure(primary.error), attempts: 1 };
  }
  const fallback = await attempt(fetchImpl, required.value, fallbackModel, request);
  if (!fallback.ok) {
    return { ok: false, error: sanitizedFailure(fallback.error), attempts: 2 };
  }
  return { ...fallback.value, attempts: 2, fallbackUsed: true };
}

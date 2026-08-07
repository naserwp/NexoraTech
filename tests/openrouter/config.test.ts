import assert from "node:assert/strict";
import { describe, test } from "node:test";
import {
  loadOpenRouterConfig,
  requireOpenRouterRequestConfig,
} from "../../src/lib/openrouter/config";

const baseEnvironment = { OPENROUTER_API_KEY: "synthetic-test-key" };

describe("OpenRouter server configuration", () => {
  test("rejects a missing API key without returning environment data", () => {
    assert.deepEqual(loadOpenRouterConfig({}), {
      ok: false,
      error: { code: "missing_api_key" },
    });
  });

  test("uses conservative defaults without requiring a model before a request", () => {
    const result = loadOpenRouterConfig(baseEnvironment);
    assert.equal(result.ok, true);
    if (!result.ok) return;
    assert.deepEqual(
      {
        primaryModel: result.value.primaryModel,
        fallbackModel: result.value.fallbackModel,
        siteUrl: result.value.siteUrl,
        appName: result.value.appName,
        timeoutMs: result.value.timeoutMs,
        maxOutputTokens: result.value.maxOutputTokens,
        dailyRequestLimit: result.value.dailyRequestLimit,
      },
      {
        primaryModel: null,
        fallbackModel: null,
        siteUrl: null,
        appName: "NexoraTech",
        timeoutMs: 30_000,
        maxOutputTokens: 1_800,
        dailyRequestLimit: 5,
      },
    );
    assert.deepEqual(requireOpenRouterRequestConfig(result.value), {
      ok: false,
      error: { code: "missing_primary_model" },
    });
  });

  test("accepts valid optional configuration at its numeric boundaries", () => {
    const result = loadOpenRouterConfig({
      ...baseEnvironment,
      OPENROUTER_PRIMARY_MODEL: "provider/primary-model",
      OPENROUTER_FALLBACK_MODEL: "provider/fallback-model",
      OPENROUTER_SITE_URL: "https://example.test/openrouter",
      OPENROUTER_APP_NAME: "NexoraTech Test",
      OPENROUTER_TIMEOUT_MS: "60000",
      OPENROUTER_MAX_OUTPUT_TOKENS: "4096",
      OPENROUTER_DAILY_REQUEST_LIMIT: "100",
    });
    assert.equal(result.ok, true);
    if (!result.ok) return;
    assert.equal(requireOpenRouterRequestConfig(result.value).ok, true);
  });

  test("rejects invalid URLs, duplicate models, and malformed optional values", () => {
    const invalidEnvironments = [
      { ...baseEnvironment, OPENROUTER_SITE_URL: "http://example.test" },
      { ...baseEnvironment, OPENROUTER_SITE_URL: "not-a-url" },
      { ...baseEnvironment, OPENROUTER_SITE_URL: `https://example.test/${"x".repeat(2_100)}` },
      { ...baseEnvironment, OPENROUTER_API_KEY: "x".repeat(4_097) },
      { ...baseEnvironment, OPENROUTER_APP_NAME: "x".repeat(81) },
      { ...baseEnvironment, OPENROUTER_TIMEOUT_MS: "999" },
      { ...baseEnvironment, OPENROUTER_TIMEOUT_MS: "30000ms" },
      { ...baseEnvironment, OPENROUTER_MAX_OUTPUT_TOKENS: "4097" },
      { ...baseEnvironment, OPENROUTER_DAILY_REQUEST_LIMIT: "0" },
      {
        ...baseEnvironment,
        OPENROUTER_PRIMARY_MODEL: "provider/model",
        OPENROUTER_FALLBACK_MODEL: "provider/model",
      },
    ];
    for (const environment of invalidEnvironments) {
      assert.deepEqual(loadOpenRouterConfig(environment), {
        ok: false,
        error: { code: "invalid_configuration" },
      });
    }
  });
});

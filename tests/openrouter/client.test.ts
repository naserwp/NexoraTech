import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { describe, test } from "node:test";
import { generateBriefingDraft } from "../../src/lib/openrouter/client";

const request = { systemPrompt: "System instructions", userPrompt: "Bounded sources" };
const environment = {
  OPENROUTER_API_KEY: "synthetic-test-key",
  OPENROUTER_PRIMARY_MODEL: "provider/primary-model",
  OPENROUTER_TIMEOUT_MS: "1000",
};
const OPENROUTER_BODY_CHUNK_BYTES = 600_000;

const validDraft = {
  title: "Daily Business Briefing",
  executive_summary: "A concise reviewed draft summary.",
  categories: ["AI & Technology"],
  actionable_ideas: ["Review the cited source before publication."],
  items: [
    {
      category: "AI & Technology",
      headline: "A bounded draft item",
      summary: "A concise summary based on the supplied source packet.",
      why_it_matters: "It may affect future planning.",
      actionable_takeaway: null,
      sources: [
        {
          source_name: "Example",
          canonical_source_url: "https://example.test/source",
          publication_date: "2026-08-08",
          event_date: "2026-08-08",
        },
      ],
    },
  ],
};

function providerResponse(
  content: unknown = validDraft,
  usage: unknown = undefined,
) {
  return new Response(
    JSON.stringify({
      choices: [{ message: { content: JSON.stringify(content) } }],
      usage,
    }),
    { status: 200, headers: { "Content-Type": "application/json" } },
  );
}

describe("OpenRouter server client", () => {
  test("returns a validated structured response and aggregate usage", async () => {
    let calls = 0;
    const fetchImpl: typeof fetch = async (_input, init) => {
      calls += 1;
      const body = JSON.parse(String(init?.body)) as Record<string, unknown>;
      assert.equal(body.model, "provider/primary-model");
      assert.equal(body.max_tokens, 1_800);
      assert.deepEqual(
        (body.response_format as { type: string }).type,
        "json_schema",
      );
      assert.equal(init?.cache, "no-store");
      return providerResponse(validDraft, {
        prompt_tokens: 100,
        completion_tokens: 200,
        total_tokens: 300,
        cost: 0.0123,
      });
    };
    const result = await generateBriefingDraft(request, { fetchImpl, environment });
    assert.equal(calls, 1);
    assert.equal(result.ok, true);
    if (!result.ok) return;
    assert.deepEqual(result.value, validDraft);
    assert.deepEqual(result.usage, {
      promptTokens: 100,
      completionTokens: 200,
      totalTokens: 300,
      reportedCostUsd: 0.0123,
    });
    assert.equal(result.attempts, 1);
    assert.equal(result.fallbackUsed, false);
  });

  test("drops malformed or unsafe aggregate usage values", async () => {
    const result = await generateBriefingDraft(request, {
      fetchImpl: async () => providerResponse(validDraft, {
        prompt_tokens: 1.5,
        completion_tokens: -1,
        total_tokens: Number.MAX_SAFE_INTEGER + 1,
        cost: 1_000_001,
      }),
      environment,
    });
    assert.equal(result.ok, true);
    if (!result.ok) return;
    assert.equal(result.usage, null);
  });

  test("never calls fetch for missing configuration or invalid prompts", async () => {
    let calls = 0;
    const fetchImpl: typeof fetch = async () => {
      calls += 1;
      return providerResponse();
    };
    const missingKey = await generateBriefingDraft(request, {
      fetchImpl,
      environment: { OPENROUTER_PRIMARY_MODEL: "provider/model" },
    });
    const missingModel = await generateBriefingDraft(request, {
      fetchImpl,
      environment: { OPENROUTER_API_KEY: "synthetic-test-key" },
    });
    const invalidRequest = await generateBriefingDraft(
      { ...request, userPrompt: "" },
      { fetchImpl, environment },
    );
    assert.equal(calls, 0);
    assert.equal(missingKey.ok ? null : missingKey.error.code, "missing_api_key");
    assert.equal(missingModel.ok ? null : missingModel.error.code, "missing_primary_model");
    assert.equal(invalidRequest.ok ? null : invalidRequest.error.code, "invalid_request");
  });

  test("falls back once after rate limiting or provider 5xx", async () => {
    for (const status of [429, 500, 503]) {
      const models: string[] = [];
      const fetchImpl: typeof fetch = async (_input, init) => {
        const body = JSON.parse(String(init?.body)) as { model: string };
        models.push(body.model);
        return models.length === 1
          ? new Response("private provider detail", { status })
          : providerResponse();
      };
      const result = await generateBriefingDraft(request, {
        fetchImpl,
        environment: {
          ...environment,
          OPENROUTER_FALLBACK_MODEL: "provider/fallback-model",
        },
      });
      assert.equal(result.ok, true);
      if (!result.ok) continue;
      assert.deepEqual(models, ["provider/primary-model", "provider/fallback-model"]);
      assert.equal(result.attempts, 2);
      assert.equal(result.fallbackUsed, true);
    }
  });

  test("times out with AbortController and permits one fallback", async () => {
    let calls = 0;
    const fetchImpl: typeof fetch = async (_input, init) => {
      calls += 1;
      if (calls === 2) return providerResponse();
      return new Promise((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => {
          reject(new DOMException("synthetic detail", "AbortError"));
        });
      });
    };
    const result = await generateBriefingDraft(request, {
      fetchImpl,
      environment: {
        ...environment,
        OPENROUTER_FALLBACK_MODEL: "provider/fallback-model",
      },
    });
    assert.equal(calls, 2);
    assert.equal(result.ok, true);
    if (result.ok) assert.equal(result.fallbackUsed, true);
  });

  test("does not fallback for 400, 401, or network errors", async () => {
    const cases: Array<{ fetchImpl: typeof fetch; code: string }> = [
      { fetchImpl: async () => new Response("raw detail", { status: 400 }), code: "request_rejected" },
      { fetchImpl: async () => new Response("raw detail", { status: 401 }), code: "authentication_failed" },
      { fetchImpl: async () => { throw new Error("raw network detail"); }, code: "network_error" },
    ];
    for (const entry of cases) {
      let calls = 0;
      const result = await generateBriefingDraft(request, {
        fetchImpl: async (...args) => {
          calls += 1;
          return entry.fetchImpl(...args);
        },
        environment: {
          ...environment,
          OPENROUTER_FALLBACK_MODEL: "provider/fallback-model",
        },
      });
      assert.equal(calls, 1);
      assert.equal(result.ok, false);
      if (!result.ok) assert.equal(result.error.code, entry.code);
    }
  });

  test("does not fallback when a fallback model is absent", async () => {
    let calls = 0;
    const result = await generateBriefingDraft(request, {
      fetchImpl: async () => {
        calls += 1;
        return new Response("rate detail", { status: 429 });
      },
      environment,
    });
    assert.equal(calls, 1);
    assert.equal(result.ok, false);
    if (!result.ok) assert.equal(result.error.code, "rate_limited");
  });

  test("rejects invalid JSON, invalid schema, unknown fields, and oversized output", async () => {
    const responses = [
      new Response("not-json", { status: 200 }),
      providerResponse({ title: "Incomplete" }),
      providerResponse({ ...validDraft, unexpected: true }),
      providerResponse({ ...validDraft, title: "x".repeat(100_001) }),
    ];
    for (const response of responses) {
      let calls = 0;
      const result = await generateBriefingDraft(request, {
        fetchImpl: async () => {
          calls += 1;
          return response;
        },
        environment: {
          ...environment,
          OPENROUTER_FALLBACK_MODEL: "provider/fallback-model",
        },
      });
      assert.equal(calls, 1);
      assert.equal(result.ok, false);
      if (!result.ok) assert.equal(result.error.code, "invalid_response");
    }
  });

  test("stops reading a provider response once the byte limit is exceeded", async () => {
    let cancelled = false;
    const oversizedChunk = new Uint8Array(OPENROUTER_BODY_CHUNK_BYTES);
    const body = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(oversizedChunk);
        controller.enqueue(oversizedChunk);
      },
      cancel() {
        cancelled = true;
      },
    });
    const result = await generateBriefingDraft(request, {
      fetchImpl: async () => new Response(body, { status: 200 }),
      environment,
    });
    assert.equal(result.ok, false);
    if (!result.ok) assert.equal(result.error.code, "invalid_response");
    assert.equal(cancelled, true);
  });

  test("never exceeds two attempts when both transient attempts fail", async () => {
    let calls = 0;
    const result = await generateBriefingDraft(request, {
      fetchImpl: async () => {
        calls += 1;
        return new Response("raw provider failure", { status: 503 });
      },
      environment: {
        ...environment,
        OPENROUTER_FALLBACK_MODEL: "provider/fallback-model",
      },
    });
    assert.equal(calls, 2);
    assert.equal(result.ok, false);
    assert.equal(result.attempts, 2);
  });

  test("sanitized failures contain no prompts, keys, headers, or provider bodies", async () => {
    const result = await generateBriefingDraft(request, {
      fetchImpl: async () =>
        new Response("private provider body synthetic-test-key", { status: 500 }),
      environment,
    });
    const serialized = JSON.stringify(result);
    for (const forbidden of [
      "synthetic-test-key",
      request.systemPrompt,
      request.userPrompt,
      "private provider body",
      "Authorization",
      "Bearer",
    ]) {
      assert.equal(serialized.includes(forbidden), false);
    }
  });

  test("keeps secret-bearing modules out of Client Components", async () => {
    const root = process.cwd();
    const clientSource = await readFile(join(root, "src/lib/openrouter/client.ts"), "utf8");
    const configSource = await readFile(join(root, "src/lib/openrouter/config.ts"), "utf8");
    assert.match(clientSource, /typeof window !== "undefined"/);
    assert.match(configSource, /typeof window !== "undefined"/);
    assert.doesNotMatch(clientSource, /["']use client["']/);
    assert.doesNotMatch(configSource, /["']use client["']/);

    const publicFiles = [
      "src/lib/supabase/browser.ts",
      "src/components/admin/admin-login-form.tsx",
      "src/components/admin/project-media-uploader.tsx",
      "src/components/interactive.tsx",
    ];
    for (const file of publicFiles) {
      const source = await readFile(join(root, file), "utf8");
      assert.doesNotMatch(source, /OPENROUTER_API_KEY|lib\/openrouter\/(client|config)/);
    }
  });
});

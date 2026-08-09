import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { describe, test } from "node:test";
import { handleGenerateBriefingRequest } from "../../src/app/api/admin/briefings/generate/route";
import { generateBriefingDraftForAdmin } from "../../src/lib/briefing-generation/server";
import type {
  GenerationDatabase,
  ValidatedBriefingGenerationRequest,
} from "../../src/lib/briefing-generation/types";

const runId = "22222222-2222-4222-8222-222222222222";
const draftId = "33333333-3333-4333-8333-333333333333";
const providerEnvironment = {
  OPENROUTER_API_KEY: "synthetic-test-key",
  OPENROUTER_PRIMARY_MODEL: "provider/primary-model",
  OPENROUTER_FALLBACK_MODEL: "provider/fallback-model",
  OPENROUTER_DAILY_REQUEST_LIMIT: "5",
};
const generationRequest: ValidatedBriefingGenerationRequest = {
  idempotencyKey: "11111111-1111-4111-8111-111111111111",
  briefingDate: "2026-08-09",
  sourcePacketSha256: "ab".repeat(32),
  sourceCharacterCount: 12,
  sources: [{
    url: "https://example.test/story",
    sourceName: "Example",
    publicationDate: "2026-08-09",
    eventDate: "2026-08-08",
    topic: "AI & Technology",
    notes: "Source notes",
  }],
};
const generatedDraft = {
  title: "Daily briefing draft",
  executive_summary: "A bounded draft summary.",
  categories: ["AI & Technology"],
  actionable_ideas: [],
  items: [{
    category: "AI & Technology",
    headline: "A source-bound item",
    summary: "A source-bound summary.",
    why_it_matters: "It informs planning.",
    actionable_takeaway: null,
    sources: [{
      source_name: "Example",
      canonical_source_url: "https://example.test/story",
      publication_date: "2026-08-09",
      event_date: "2026-08-08",
    }],
  }],
};

function generationDatabase(overrides: Partial<GenerationDatabase> = {}) {
  const calls = { reserve: 0, complete: 0, fail: 0 };
  const value: GenerationDatabase = {
    async reserve() {
      calls.reserve += 1;
      return { ok: true, value: { runId, draftId: null, status: "in_progress", isNew: true } };
    },
    async complete() {
      calls.complete += 1;
      return { ok: true, value: { runId, draftId, status: "completed" } };
    },
    async fail() {
      calls.fail += 1;
    },
    ...overrides,
  };
  return { value, calls };
}

describe("protected briefing generation route", () => {
  const validBody = {
    idempotencyKey: "11111111-1111-4111-8111-111111111111",
    briefingDate: "2026-08-09",
    sources: [{
      url: "https://example.test/story",
      sourceName: "Example",
      publicationDate: "2026-08-09",
      eventDate: "2026-08-08",
      topic: "AI & Technology",
      notes: "Bounded notes",
    }],
  };

  test("rejects unauthenticated and unapproved requests before execution", async () => {
    for (const [authorization, status] of [["unauthenticated", 401], ["forbidden", 403]] as const) {
      let executions = 0;
      const response = await handleGenerateBriefingRequest(
        new Request("https://example.test/api/admin/briefings/generate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(validBody),
        }),
        {
          authorize: async () => ({ status: authorization }),
          execute: async () => {
            executions += 1;
            throw new Error("must not execute");
          },
        },
      );
      assert.equal(response.status, status);
      assert.equal(executions, 0);
    }
  });

  test("rejects invalid content and returns only the safe success shape", async () => {
    const dependencies = {
      authorize: async () => ({ status: "approved" as const, supabase: {} }),
      execute: async () => ({
        ok: true as const,
        value: { runId: "run-id", draftId: "draft-id", status: "completed" as const },
      }),
    };
    const unsupported = await handleGenerateBriefingRequest(
      new Request("https://example.test", { method: "POST", body: "{}" }),
      dependencies,
    );
    assert.equal(unsupported.status, 415);

    const malformed = await handleGenerateBriefingRequest(
      new Request("https://example.test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: "{",
      }),
      dependencies,
    );
    assert.equal(malformed.status, 400);

    const success = await handleGenerateBriefingRequest(
      new Request("https://example.test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(validBody),
      }),
      dependencies,
    );
    assert.equal(success.status, 201);
    assert.deepEqual(await success.json(), { runId: "run-id", draftId: "draft-id", status: "completed" });
  });

  test("stops oversized bodies before orchestration", async () => {
    let executions = 0;
    const response = await handleGenerateBriefingRequest(
      new Request("https://example.test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: "x".repeat(65_537),
      }),
      {
        authorize: async () => ({ status: "approved", supabase: {} }),
        execute: async () => {
          executions += 1;
          throw new Error("must not execute");
        },
      },
    );
    assert.equal(response.status, 413);
    assert.equal(executions, 0);
  });

  test("reauthorizes, bounds JSON, and exposes only safe output", async () => {
    const route = await readFile("src/app/api/admin/briefings/generate/route.ts", "utf8");
    assert.match(route, /export const runtime = "nodejs"/);
    assert.match(route, /getApprovedAdminAuthorization\(\)/);
    assert.match(route, /readBoundedJsonBody\(request\)/);
    assert.match(route, /validateBriefingGenerationRequest/);
    assert.match(route, /Cache-Control.*no-store/);
    assert.match(route, /401/);
    assert.match(route, /403/);
    assert.match(route, /415/);
    assert.doesNotMatch(route, /OPENROUTER_API_KEY|systemPrompt|userPrompt|provider response/i);
  });

  test("has no public or client import path", async () => {
    const files = [
      "src/components/interactive.tsx",
      "src/lib/supabase/browser.ts",
      "src/app/briefing/page.tsx",
      "src/app/briefing/[slug]/page.tsx",
    ];
    for (const file of files) {
      const source = await readFile(file, "utf8");
      assert.doesNotMatch(source, /briefing-generation|generateBriefingDraft|OPENROUTER_/);
    }
  });
});

describe("briefing generation orchestration", () => {
  test("reserves, uses the mocked provider, and persists an atomic draft", async () => {
    const database = generationDatabase();
    let providerCalls = 0;
    const result = await generateBriefingDraftForAdmin(generationRequest, {
      database: database.value,
      environment: providerEnvironment,
      generate: async () => {
        providerCalls += 1;
        return { ok: true, value: generatedDraft, model: "provider/primary-model", usage: null, attempts: 1, fallbackUsed: false };
      },
    });
    assert.deepEqual(result, { ok: true, value: { runId, draftId, status: "completed" } });
    assert.deepEqual({ ...database.calls, providerCalls }, { reserve: 1, complete: 1, fail: 0, providerCalls: 1 });
  });

  test("returns an idempotent replay without a provider call", async () => {
    const database = generationDatabase({
      async reserve() {
        return { ok: true, value: { runId, draftId, status: "completed", isNew: false } };
      },
    });
    let providerCalls = 0;
    const result = await generateBriefingDraftForAdmin(generationRequest, {
      database: database.value,
      environment: providerEnvironment,
      generate: async () => {
        providerCalls += 1;
        throw new Error("must not execute");
      },
    });
    assert.equal(result.ok, true);
    assert.equal(providerCalls, 0);
  });

  test("rejects quota and digest conflicts before provider execution", async () => {
    for (const code of ["daily_limit_reached", "idempotency_conflict"]) {
      const database = generationDatabase({ async reserve() { return { ok: false, code }; } });
      let providerCalls = 0;
      const result = await generateBriefingDraftForAdmin(generationRequest, {
        database: database.value,
        environment: providerEnvironment,
        generate: async () => {
          providerCalls += 1;
          throw new Error("must not execute");
        },
      });
      assert.equal(result.ok, false);
      assert.equal(providerCalls, 0);
    }
  });

  test("records only a safe failure for provider or attribution failure", async () => {
    const cases = [
      { ok: false as const, error: { code: "request_rejected" as const, retryable: false }, attempts: 1 },
      { ok: true as const, value: { ...generatedDraft, items: [{ ...generatedDraft.items[0], sources: [{ ...generatedDraft.items[0].sources[0], canonical_source_url: "https://invented.test/" }] }] }, model: "provider/primary-model", usage: null, attempts: 1, fallbackUsed: false },
    ];
    for (const generated of cases) {
      const database = generationDatabase();
      const result = await generateBriefingDraftForAdmin(generationRequest, {
        database: database.value,
        environment: providerEnvironment,
        generate: async () => generated,
      });
      assert.equal(result.ok, false);
      assert.equal(database.calls.complete, 0);
      assert.equal(database.calls.fail, 1);
    }
  });

  test("records a sanitized persistence failure", async () => {
    const database = generationDatabase({ async complete() { return { ok: false, code: "briefing_date_conflict" }; } });
    const result = await generateBriefingDraftForAdmin(generationRequest, {
      database: database.value,
      environment: providerEnvironment,
      generate: async () => ({ ok: true, value: generatedDraft, model: "provider/primary-model", usage: null, attempts: 1, fallbackUsed: false }),
    });
    assert.deepEqual(result, { ok: false, status: 409, code: "persistence_failed" });
    assert.equal(database.calls.fail, 1);
  });

  test("sanitizes unexpected database and provider exceptions", async () => {
    const reserveFailure = generationDatabase({
      async reserve() { throw new Error("raw database detail"); },
    });
    assert.deepEqual(
      await generateBriefingDraftForAdmin(generationRequest, {
        database: reserveFailure.value,
        environment: providerEnvironment,
      }),
      { ok: false, status: 503, code: "generation_unavailable" },
    );

    const providerFailure = generationDatabase({
      async fail() { throw new Error("raw failure detail"); },
    });
    assert.deepEqual(
      await generateBriefingDraftForAdmin(generationRequest, {
        database: providerFailure.value,
        environment: providerEnvironment,
        generate: async () => { throw new Error("raw provider detail"); },
      }),
      { ok: false, status: 502, code: "generation_failed" },
    );
  });
});

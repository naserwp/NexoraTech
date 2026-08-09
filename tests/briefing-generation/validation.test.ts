import assert from "node:assert/strict";
import { describe, test } from "node:test";
import {
  BRIEFING_GENERATION_MAX_BODY_BYTES,
  BRIEFING_GENERATION_MAX_SOURCES,
} from "../../src/lib/briefing-generation/config";
import { validateBriefingGenerationRequest } from "../../src/lib/briefing-generation/validation";

const source = {
  url: "https://example.test/story",
  sourceName: "Example Publisher",
  publicationDate: "2026-08-09",
  eventDate: "2026-08-08",
  topic: "AI & Technology",
  notes: "A bounded factual source note.",
};

function request(overrides: Record<string, unknown> = {}) {
  return {
    idempotencyKey: "11111111-1111-4111-8111-111111111111",
    briefingDate: "2026-08-09",
    sources: [source],
    ...overrides,
  };
}

describe("briefing generation request validation", () => {
  test("accepts the exact bounded contract and creates a stable digest", () => {
    const first = validateBriefingGenerationRequest(request());
    const second = validateBriefingGenerationRequest(request());
    assert.equal(first.ok, true);
    assert.equal(second.ok, true);
    if (!first.ok || !second.ok) return;
    assert.match(first.value.sourcePacketSha256, /^[0-9a-f]{64}$/);
    assert.equal(first.value.sourcePacketSha256, second.value.sourcePacketSha256);
  });

  test("rejects unknown request or packet fields", () => {
    assert.equal(validateBriefingGenerationRequest(request({ model: "attacker/model" })).ok, false);
    assert.equal(
      validateBriefingGenerationRequest(request({ sources: [{ ...source, prompt: "override" }] })).ok,
      false,
    );
  });

  test("rejects invalid packet counts, fields, dates, and topics", () => {
    const invalid = [
      request({ sources: [] }),
      request({ sources: Array.from({ length: BRIEFING_GENERATION_MAX_SOURCES + 1 }, (_, index) => ({ ...source, url: `https://example.test/${index}` })) }),
      request({ sources: [{ ...source, url: "http://example.test/story" }] }),
      request({ sources: [{ ...source, url: "https://user:pass@example.test/story" }] }),
      request({ sources: [{ ...source, url: "https://127.0.0.1/story" }] }),
      request({ sources: [{ ...source, publicationDate: "2026-02-30" }] }),
      request({ sources: [{ ...source, topic: "Invented topic" }] }),
      request({ sources: [{ ...source, notes: "" }] }),
    ];
    for (const value of invalid) assert.equal(validateBriefingGenerationRequest(value).ok, false);
  });

  test("rejects duplicate canonical URLs and source limits", () => {
    assert.equal(
      validateBriefingGenerationRequest(request({ sources: [source, { ...source }] })).ok,
      false,
    );
    assert.equal(
      validateBriefingGenerationRequest(request({ sources: [{ ...source, notes: "x".repeat(4_001) }] })).ok,
      false,
    );
    const combined = Array.from({ length: 8 }, (_, index) => ({
      ...source,
      url: `https://example.test/${index}`,
      notes: "x".repeat(4_000),
    }));
    assert.equal(validateBriefingGenerationRequest(request({ sources: combined })).ok, false);
    const serialized = Array.from({ length: 12 }, (_, index) => ({
      ...source,
      url: `https://example.test/${index}/${"u".repeat(1_900)}`,
      sourceName: "n".repeat(200),
      notes: "x".repeat(1_200),
      administratorContext: "c".repeat(500),
    }));
    assert.equal(validateBriefingGenerationRequest(request({ sources: serialized })).ok, false);
  });

  test("rejects oversized bodies and recognizable secret material", () => {
    assert.deepEqual(validateBriefingGenerationRequest(request(), BRIEFING_GENERATION_MAX_BODY_BYTES + 1), {
      ok: false,
      code: "request_too_large",
    });
    assert.equal(
      validateBriefingGenerationRequest(request({ sources: [{ ...source, notes: "api_key=synthetic-secret-value" }] })).ok,
      false,
    );
  });
});

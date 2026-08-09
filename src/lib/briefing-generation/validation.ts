import { createHash } from "node:crypto";
import { isIP } from "node:net";
import {
  BRIEFING_GENERATION_MAX_BODY_BYTES,
  BRIEFING_GENERATION_MAX_SOURCES,
  BRIEFING_GENERATION_MAX_SERIALIZED_SOURCE_CHARACTERS,
  BRIEFING_GENERATION_MAX_SOURCE_CHARACTERS,
  briefingTopics,
  type BriefingTopic,
} from "./config";
import type { BriefingSourcePacket, ValidatedBriefingGenerationRequest } from "./types";

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const isoDatePattern = /^\d{4}-\d{2}-\d{2}$/;
const forbiddenSensitivePattern = /(?:-----BEGIN [A-Z ]*PRIVATE KEY-----|\bBearer\s+[A-Za-z0-9._~-]{12,}|\b(?:api[_-]?key|password|secret|token)\s*[:=]\s*\S{8,})/i;
const controlCharacterPattern = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/;

export type GenerationValidationResult =
  | { ok: true; value: ValidatedBriefingGenerationRequest }
  | { ok: false; code: "invalid_request" | "request_too_large" };

function exactKeys(record: Record<string, unknown>, required: string[], optional: string[] = []) {
  const allowed = new Set([...required, ...optional]);
  const keys = Object.keys(record);
  return required.every((key) => keys.includes(key)) && keys.every((key) => allowed.has(key));
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function boundedText(value: unknown, minimum: number, maximum: number): value is string {
  return (
    typeof value === "string" &&
    value.trim() === value &&
    value.length >= minimum &&
    value.length <= maximum &&
    !controlCharacterPattern.test(value) &&
    !forbiddenSensitivePattern.test(value)
  );
}

function validDate(value: unknown): value is string {
  if (typeof value !== "string" || !isoDatePattern.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(parsed.valueOf()) && parsed.toISOString().slice(0, 10) === value;
}

function canonicalHttpsUrl(value: unknown) {
  if (typeof value !== "string" || value.length < 8 || value.length > 2_048) return null;
  try {
    const url = new URL(value);
    const host = url.hostname.toLowerCase();
    if (
      url.protocol !== "https:" ||
      url.username ||
      url.password ||
      url.hash ||
      host === "localhost" ||
      host.endsWith(".localhost") ||
      host.endsWith(".local") ||
      isIP(host) !== 0
    ) {
      return null;
    }
    url.hostname = host;
    return url.toString();
  } catch {
    return null;
  }
}

function parseSource(value: unknown): BriefingSourcePacket | null {
  if (
    !isRecord(value) ||
    !exactKeys(
      value,
      ["url", "sourceName", "publicationDate", "eventDate", "topic", "notes"],
      ["administratorContext"],
    )
  ) {
    return null;
  }
  const url = canonicalHttpsUrl(value.url);
  if (
    !url ||
    !boundedText(value.sourceName, 1, 200) ||
    !validDate(value.publicationDate) ||
    !validDate(value.eventDate) ||
    !briefingTopics.includes(value.topic as BriefingTopic) ||
    !boundedText(value.notes, 1, 4_000) ||
    (value.administratorContext !== undefined &&
      !boundedText(value.administratorContext, 1, 1_000))
  ) {
    return null;
  }
  return {
    url,
    sourceName: value.sourceName,
    publicationDate: value.publicationDate,
    eventDate: value.eventDate,
    topic: value.topic as BriefingTopic,
    notes: value.notes,
    ...(value.administratorContext === undefined
      ? {}
      : { administratorContext: value.administratorContext }),
  };
}

function stableSourceDigest(sources: BriefingSourcePacket[]) {
  return createHash("sha256").update(JSON.stringify(sources)).digest("hex");
}

export function validateBriefingGenerationRequest(
  input: unknown,
  bodyBytes?: number,
): GenerationValidationResult {
  if (bodyBytes !== undefined && bodyBytes > BRIEFING_GENERATION_MAX_BODY_BYTES) {
    return { ok: false, code: "request_too_large" };
  }
  if (
    !isRecord(input) ||
    !exactKeys(input, ["idempotencyKey", "briefingDate", "sources"]) ||
    typeof input.idempotencyKey !== "string" ||
    !uuidPattern.test(input.idempotencyKey) ||
    !validDate(input.briefingDate) ||
    !Array.isArray(input.sources) ||
    input.sources.length < 1 ||
    input.sources.length > BRIEFING_GENERATION_MAX_SOURCES
  ) {
    return { ok: false, code: "invalid_request" };
  }
  const sources = input.sources.map(parseSource);
  if (sources.some((source) => source === null)) {
    return { ok: false, code: "invalid_request" };
  }
  const validSources = sources as BriefingSourcePacket[];
  const urls = validSources.map((source) => source.url);
  if (new Set(urls).size !== urls.length) {
    return { ok: false, code: "invalid_request" };
  }
  const sourceCharacterCount = validSources.reduce(
    (total, source) => total + source.notes.length + (source.administratorContext?.length ?? 0),
    0,
  );
  if (sourceCharacterCount > BRIEFING_GENERATION_MAX_SOURCE_CHARACTERS) {
    return { ok: false, code: "invalid_request" };
  }
  if (JSON.stringify(validSources).length > BRIEFING_GENERATION_MAX_SERIALIZED_SOURCE_CHARACTERS) {
    return { ok: false, code: "invalid_request" };
  }
  return {
    ok: true,
    value: {
      idempotencyKey: input.idempotencyKey.toLowerCase(),
      briefingDate: input.briefingDate,
      sources: validSources,
      sourcePacketSha256: stableSourceDigest(validSources),
      sourceCharacterCount,
    },
  };
}

export async function readBoundedJsonBody(request: Request) {
  const declared = request.headers.get("content-length");
  if (declared && /^\d+$/.test(declared) && Number(declared) > BRIEFING_GENERATION_MAX_BODY_BYTES) {
    await request.body?.cancel();
    return { ok: false as const, code: "request_too_large" as const };
  }
  if (!request.body) return { ok: false as const, code: "invalid_json" as const };
  const reader = request.body.getReader();
  const decoder = new TextDecoder();
  let bytes = 0;
  let text = "";
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > BRIEFING_GENERATION_MAX_BODY_BYTES) {
        await reader.cancel();
        return { ok: false as const, code: "request_too_large" as const };
      }
      text += decoder.decode(value, { stream: true });
    }
    text += decoder.decode();
  } finally {
    reader.releaseLock();
  }
  try {
    return { ok: true as const, value: JSON.parse(text) as unknown, bytes };
  } catch {
    return { ok: false as const, code: "invalid_json" as const };
  }
}

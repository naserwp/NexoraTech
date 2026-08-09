import { generateBriefingDraft } from "@/lib/openrouter/client";
import { loadOpenRouterConfig, requireOpenRouterRequestConfig } from "@/lib/openrouter/config";
import type { BriefingGenerationOutput, OpenRouterGenerationResult } from "@/lib/openrouter/types";
import {
  BRIEFING_GENERATION_DAILY_LIMIT,
  BRIEFING_GENERATION_PROMPT_VERSION,
  BRIEFING_GENERATION_SCHEMA_VERSION,
} from "./config";
import { buildBriefingPrompt } from "./prompt";
import type {
  BriefingSourcePacket,
  GenerateBriefingDependencies,
  GenerateBriefingResult,
  GenerationDatabase,
  ReservationResult,
  SafeGenerationResponse,
  ValidatedBriefingGenerationRequest,
} from "./types";

if (typeof window !== "undefined") {
  throw new Error("Briefing generation is server-only.");
}

type RpcResult = { data: unknown; error: { message?: string } | null };
export type SupabaseRpcClient = {
  rpc(name: string, parameters: Record<string, unknown>): PromiseLike<RpcResult>;
};

const safeDatabaseCodes = [
  "daily_limit_reached",
  "idempotency_conflict",
  "briefing_date_conflict",
  "invalid_run_state",
] as const;

function safeDatabaseCode(error: { message?: string } | null) {
  const message = error?.message ?? "";
  return safeDatabaseCodes.find((code) => message.includes(code)) ?? "database_unavailable";
}

function firstRecord(data: unknown) {
  const value = Array.isArray(data) ? data[0] : data;
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function safeResponse(record: Record<string, unknown>): SafeGenerationResponse | null {
  if (
    typeof record.run_id !== "string" ||
    !["completed", "in_progress", "stale", "failed"].includes(String(record.run_status)) ||
    (record.briefing_id !== null && typeof record.briefing_id !== "string")
  ) {
    return null;
  }
  return {
    runId: record.run_id,
    draftId: typeof record.briefing_id === "string" ? record.briefing_id : null,
    status: record.run_status as SafeGenerationResponse["status"],
  };
}

export function createBriefingGenerationDatabase(supabase: SupabaseRpcClient): GenerationDatabase {
  return {
    async reserve(input) {
      const { data, error } = await supabase.rpc("reserve_briefing_generation_run", {
        p_idempotency_key: input.request.idempotencyKey,
        p_briefing_date: input.request.briefingDate,
        p_prompt_version: input.promptVersion,
        p_output_schema_version: input.schemaVersion,
        p_primary_model: input.primaryModel,
        p_fallback_model: input.fallbackModel,
        p_source_packet_sha256: input.request.sourcePacketSha256,
        p_source_count: input.request.sources.length,
        p_source_character_count: input.request.sourceCharacterCount,
        p_daily_limit: input.dailyLimit,
      });
      if (error) return { ok: false, code: safeDatabaseCode(error) };
      const record = firstRecord(data);
      const response = record ? safeResponse(record) : null;
      if (!record || !response || typeof record.is_new !== "boolean") {
        return { ok: false, code: "database_unavailable" };
      }
      return { ok: true, value: { ...response, isNew: record.is_new } as ReservationResult };
    },
    async complete(input) {
      const { data, error } = await supabase.rpc("complete_briefing_generation_run", {
        p_run_id: input.runId,
        p_draft: input.draft,
        p_source_manifest: input.sourceManifest,
        p_selected_model: input.model,
        p_attempt_count: input.attempts,
        p_fallback_used: input.fallbackUsed,
        p_prompt_tokens: input.usage?.promptTokens ?? null,
        p_completion_tokens: input.usage?.completionTokens ?? null,
        p_total_tokens: input.usage?.totalTokens ?? null,
        p_provider_reported_cost_usd: input.usage?.reportedCostUsd ?? null,
      });
      if (error) return { ok: false, code: safeDatabaseCode(error) };
      const record = firstRecord(data);
      const response = record ? safeResponse(record) : null;
      return response
        ? { ok: true, value: response }
        : { ok: false, code: "database_unavailable" };
    },
    async fail(input) {
      await supabase.rpc("fail_briefing_generation_run", {
        p_run_id: input.runId,
        p_failure_code: input.code,
        p_attempt_count: input.attempts,
        p_fallback_used: input.fallbackUsed,
      });
    },
  };
}

function sourceManifest(sources: BriefingSourcePacket[]) {
  return sources.map(({ url, sourceName, publicationDate, eventDate, topic }) => ({
    url,
    sourceName,
    publicationDate,
    eventDate,
    topic,
  }));
}

function outputUsesOnlySuppliedSources(
  output: BriefingGenerationOutput,
  sources: BriefingSourcePacket[],
) {
  const supplied = new Set(
    sources.map((source) =>
      JSON.stringify([
        source.url,
        source.sourceName,
        source.publicationDate,
        source.eventDate,
        source.topic,
      ]),
    ),
  );
  const suppliedTopics = new Set(sources.map((source) => source.topic));
  return (
    output.categories.every((category) => suppliedTopics.has(category as BriefingSourcePacket["topic"])) &&
    output.items.every(
      (item) =>
        output.categories.includes(item.category) &&
        item.sources.every((source) =>
          supplied.has(
            JSON.stringify([
              source.canonical_source_url,
              source.source_name,
              source.publication_date,
              source.event_date,
              item.category,
            ]),
          ),
        ),
    )
  );
}

export async function generateBriefingDraftForAdmin(
  request: ValidatedBriefingGenerationRequest,
  dependencies: GenerateBriefingDependencies,
): Promise<GenerateBriefingResult> {
  const loaded = loadOpenRouterConfig(dependencies.environment);
  if (!loaded.ok) return { ok: false, status: 503, code: "generation_unavailable" };
  const configured = requireOpenRouterRequestConfig(loaded.value);
  if (!configured.ok) return { ok: false, status: 503, code: "generation_unavailable" };

  let reservation: Awaited<ReturnType<GenerationDatabase["reserve"]>>;
  try {
    reservation = await dependencies.database.reserve({
      request,
      promptVersion: BRIEFING_GENERATION_PROMPT_VERSION,
      schemaVersion: BRIEFING_GENERATION_SCHEMA_VERSION,
      primaryModel: configured.value.primaryModel,
      fallbackModel: configured.value.fallbackModel,
      dailyLimit: Math.min(configured.value.dailyRequestLimit, BRIEFING_GENERATION_DAILY_LIMIT),
    });
  } catch {
    return { ok: false, status: 503, code: "generation_unavailable" };
  }
  if (!reservation.ok) {
    if (reservation.code === "daily_limit_reached") {
      return { ok: false, status: 429, code: "daily_limit_reached" };
    }
    if (reservation.code === "idempotency_conflict") {
      return { ok: false, status: 409, code: "idempotency_conflict" };
    }
    return { ok: false, status: 503, code: "generation_unavailable" };
  }
  if (!reservation.value.isNew) {
    return { ok: true, value: {
      runId: reservation.value.runId,
      draftId: reservation.value.draftId,
      status: reservation.value.status,
    } };
  }

  const prompt = buildBriefingPrompt(request);
  const provider = dependencies.generate ?? generateBriefingDraft;
  let generated: OpenRouterGenerationResult;
  try {
    generated = await provider(prompt, { environment: dependencies.environment });
  } catch {
    try {
      await dependencies.database.fail({
        runId: reservation.value.runId,
        code: "network_error",
        attempts: 0,
        fallbackUsed: false,
      });
    } catch {}
    return { ok: false, status: 502, code: "generation_failed" };
  }
  if (!generated.ok) {
    try {
      await dependencies.database.fail({
        runId: reservation.value.runId,
        code: generated.error.code,
        attempts: generated.attempts,
        fallbackUsed: generated.attempts === 2,
      });
    } catch {}
    return { ok: false, status: 502, code: "generation_failed" };
  }
  if (!outputUsesOnlySuppliedSources(generated.value, request.sources)) {
    try {
      await dependencies.database.fail({
        runId: reservation.value.runId,
        code: "invalid_response",
        attempts: generated.attempts,
        fallbackUsed: generated.fallbackUsed,
      });
    } catch {}
    return { ok: false, status: 502, code: "generation_failed" };
  }

  let completed: Awaited<ReturnType<GenerationDatabase["complete"]>>;
  try {
    completed = await dependencies.database.complete({
      runId: reservation.value.runId,
      draft: generated.value,
      sourceManifest: sourceManifest(request.sources),
      model: generated.model,
      attempts: generated.attempts,
      fallbackUsed: generated.fallbackUsed,
      usage: generated.usage,
    });
  } catch {
    completed = { ok: false, code: "database_unavailable" };
  }
  if (!completed.ok) {
    try {
      await dependencies.database.fail({
        runId: reservation.value.runId,
        code: "persistence_failed",
        attempts: generated.attempts,
        fallbackUsed: generated.fallbackUsed,
      });
    } catch {}
    return { ok: false, status: completed.code === "briefing_date_conflict" ? 409 : 503, code: "persistence_failed" };
  }
  return { ok: true, value: completed.value };
}

import type { BriefingGenerationOutput, OpenRouterGenerationResult } from "@/lib/openrouter/types";
import type { BriefingTopic } from "./config";

export type BriefingSourcePacket = {
  url: string;
  sourceName: string;
  publicationDate: string;
  eventDate: string;
  topic: BriefingTopic;
  notes: string;
  administratorContext?: string;
};

export type ValidatedBriefingGenerationRequest = {
  idempotencyKey: string;
  briefingDate: string;
  sources: BriefingSourcePacket[];
  sourcePacketSha256: string;
  sourceCharacterCount: number;
};

export type SafeGenerationStatus =
  | "completed"
  | "in_progress"
  | "stale"
  | "failed";

export type SafeGenerationResponse = {
  runId: string;
  draftId: string | null;
  status: SafeGenerationStatus;
};

export type ReservationResult = SafeGenerationResponse & { isNew: boolean };

export type GenerationDatabase = {
  reserve(input: {
    request: ValidatedBriefingGenerationRequest;
    promptVersion: string;
    schemaVersion: string;
    primaryModel: string;
    fallbackModel: string | null;
    dailyLimit: number;
  }): Promise<{ ok: true; value: ReservationResult } | { ok: false; code: string }>;
  complete(input: {
    runId: string;
    draft: BriefingGenerationOutput;
    sourceManifest: Array<Omit<BriefingSourcePacket, "notes" | "administratorContext">>;
    model: string;
    attempts: number;
    fallbackUsed: boolean;
    usage: Extract<OpenRouterGenerationResult, { ok: true }>["usage"];
  }): Promise<{ ok: true; value: SafeGenerationResponse } | { ok: false; code: string }>;
  fail(input: {
    runId: string;
    code: string;
    attempts: number;
    fallbackUsed: boolean;
  }): Promise<void>;
};

export type GenerateBriefingDependencies = {
  database: GenerationDatabase;
  environment?: Record<string, string | undefined>;
  generate?: (
    request: { systemPrompt: string; userPrompt: string },
    dependencies?: { environment?: Record<string, string | undefined> },
  ) => Promise<OpenRouterGenerationResult>;
};

export type GenerateBriefingResult =
  | { ok: true; value: SafeGenerationResponse }
  | {
      ok: false;
      status: number;
      code:
        | "generation_unavailable"
        | "daily_limit_reached"
        | "idempotency_conflict"
        | "generation_failed"
        | "persistence_failed";
    };

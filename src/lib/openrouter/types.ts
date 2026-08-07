export type OpenRouterConfig = {
  apiKey: string;
  primaryModel: string | null;
  fallbackModel: string | null;
  siteUrl: string | null;
  appName: string;
  timeoutMs: number;
  maxOutputTokens: number;
  dailyRequestLimit: number;
};

export type OpenRouterEnvironment = Record<string, string | undefined>;

export type OpenRouterRequestConfig = OpenRouterConfig & {
  primaryModel: string;
};

export type OpenRouterConfigErrorCode =
  | "missing_api_key"
  | "missing_primary_model"
  | "invalid_configuration";

export type OpenRouterConfigResult<T = OpenRouterConfig> =
  | { ok: true; value: T }
  | { ok: false; error: { code: OpenRouterConfigErrorCode } };

export type BriefingSourceDraft = {
  source_name: string;
  canonical_source_url: string;
  publication_date: string;
  event_date: string;
};

export type BriefingItemDraft = {
  category: string;
  headline: string;
  summary: string;
  why_it_matters: string;
  actionable_takeaway: string | null;
  sources: BriefingSourceDraft[];
};

export type BriefingGenerationOutput = {
  title: string;
  executive_summary: string;
  categories: string[];
  actionable_ideas: string[];
  items: BriefingItemDraft[];
};

export type OpenRouterGenerationRequest = {
  systemPrompt: string;
  userPrompt: string;
};

export type OpenRouterUsage = {
  promptTokens: number | null;
  completionTokens: number | null;
  totalTokens: number | null;
  reportedCostUsd: number | null;
};

export type OpenRouterErrorCode =
  | OpenRouterConfigErrorCode
  | "invalid_request"
  | "authentication_failed"
  | "request_rejected"
  | "rate_limited"
  | "provider_unavailable"
  | "timeout"
  | "network_error"
  | "invalid_response";

export type OpenRouterGenerationResult =
  | {
      ok: true;
      value: BriefingGenerationOutput;
      model: string;
      usage: OpenRouterUsage | null;
      attempts: number;
      fallbackUsed: boolean;
    }
  | {
      ok: false;
      error: { code: OpenRouterErrorCode; retryable: boolean };
      attempts: number;
    };

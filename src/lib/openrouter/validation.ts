import type {
  BriefingGenerationOutput,
  BriefingItemDraft,
  BriefingSourceDraft,
  OpenRouterGenerationRequest,
} from "./types";

export const OPENROUTER_MAX_PROVIDER_BODY_BYTES = 1_048_576;
export const OPENROUTER_MAX_STRUCTURED_OUTPUT_CHARS = 100_000;

const isoDatePattern = /^\d{4}-\d{2}-\d{2}$/;

function exactKeys(value: Record<string, unknown>, expected: readonly string[]) {
  const keys = Object.keys(value).sort();
  return (
    keys.length === expected.length &&
    keys.every((key, index) => key === [...expected].sort()[index])
  );
}

function record(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function boundedString(value: unknown, minimum: number, maximum: number) {
  return (
    typeof value === "string" &&
    value.trim() === value &&
    value.length >= minimum &&
    value.length <= maximum
  );
}

function stringArray(value: unknown, maximumItems: number, maximumLength: number) {
  return (
    Array.isArray(value) &&
    value.length <= maximumItems &&
    value.every((item) => boundedString(item, 1, maximumLength))
  );
}

function validDate(value: unknown) {
  if (typeof value !== "string" || !isoDatePattern.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(parsed.valueOf()) && parsed.toISOString().slice(0, 10) === value;
}

function validHttpsUrl(value: unknown) {
  if (typeof value !== "string" || value.length > 2_048) return false;
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password && !url.hash;
  } catch {
    return false;
  }
}

function source(value: unknown): value is BriefingSourceDraft {
  if (
    !record(value) ||
    !exactKeys(value, [
      "canonical_source_url",
      "event_date",
      "publication_date",
      "source_name",
    ])
  ) {
    return false;
  }
  return (
    boundedString(value.source_name, 1, 200) &&
    validHttpsUrl(value.canonical_source_url) &&
    validDate(value.publication_date) &&
    validDate(value.event_date)
  );
}

function item(value: unknown): value is BriefingItemDraft {
  if (
    !record(value) ||
    !exactKeys(value, [
      "actionable_takeaway",
      "category",
      "headline",
      "sources",
      "summary",
      "why_it_matters",
    ])
  ) {
    return false;
  }
  return (
    boundedString(value.category, 1, 120) &&
    boundedString(value.headline, 1, 240) &&
    boundedString(value.summary, 1, 10_000) &&
    boundedString(value.why_it_matters, 1, 10_000) &&
    (value.actionable_takeaway === null ||
      boundedString(value.actionable_takeaway, 1, 5_000)) &&
    Array.isArray(value.sources) &&
    value.sources.length >= 1 &&
    value.sources.length <= 5 &&
    value.sources.every(source)
  );
}

export function validateGenerationRequest(request: OpenRouterGenerationRequest) {
  return (
    boundedString(request.systemPrompt, 1, 20_000) &&
    boundedString(request.userPrompt, 1, 50_000)
  );
}

export function parseBriefingGenerationOutput(
  value: unknown,
): BriefingGenerationOutput | null {
  if (
    !record(value) ||
    !exactKeys(value, [
      "actionable_ideas",
      "categories",
      "executive_summary",
      "items",
      "title",
    ])
  ) {
    return null;
  }
  if (
    !boundedString(value.title, 1, 180) ||
    !boundedString(value.executive_summary, 1, 10_000) ||
    !stringArray(value.categories, 10, 120) ||
    !stringArray(value.actionable_ideas, 10, 1_000) ||
    !Array.isArray(value.items) ||
    value.items.length < 1 ||
    value.items.length > 20 ||
    !value.items.every(item)
  ) {
    return null;
  }
  return value as BriefingGenerationOutput;
}

export const briefingJsonSchema = {
  type: "object",
  additionalProperties: false,
  required: ["title", "executive_summary", "categories", "actionable_ideas", "items"],
  properties: {
    title: { type: "string", minLength: 1, maxLength: 180 },
    executive_summary: { type: "string", minLength: 1, maxLength: 10_000 },
    categories: {
      type: "array",
      maxItems: 10,
      items: { type: "string", minLength: 1, maxLength: 120 },
    },
    actionable_ideas: {
      type: "array",
      maxItems: 10,
      items: { type: "string", minLength: 1, maxLength: 1_000 },
    },
    items: {
      type: "array",
      minItems: 1,
      maxItems: 20,
      items: {
        type: "object",
        additionalProperties: false,
        required: [
          "category",
          "headline",
          "summary",
          "why_it_matters",
          "actionable_takeaway",
          "sources",
        ],
        properties: {
          category: { type: "string", minLength: 1, maxLength: 120 },
          headline: { type: "string", minLength: 1, maxLength: 240 },
          summary: { type: "string", minLength: 1, maxLength: 10_000 },
          why_it_matters: { type: "string", minLength: 1, maxLength: 10_000 },
          actionable_takeaway: {
            anyOf: [
              { type: "string", minLength: 1, maxLength: 5_000 },
              { type: "null" },
            ],
          },
          sources: {
            type: "array",
            minItems: 1,
            maxItems: 5,
            items: {
              type: "object",
              additionalProperties: false,
              required: [
                "source_name",
                "canonical_source_url",
                "publication_date",
                "event_date",
              ],
              properties: {
                source_name: { type: "string", minLength: 1, maxLength: 200 },
                canonical_source_url: { type: "string", format: "uri", maxLength: 2_048 },
                publication_date: { type: "string", format: "date" },
                event_date: { type: "string", format: "date" },
              },
            },
          },
        },
      },
    },
  },
} as const;

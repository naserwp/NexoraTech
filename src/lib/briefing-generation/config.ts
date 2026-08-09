export const BRIEFING_GENERATION_DAILY_LIMIT = 5;
export const BRIEFING_GENERATION_MAX_BODY_BYTES = 65_536;
export const BRIEFING_GENERATION_MAX_SOURCES = 12;
export const BRIEFING_GENERATION_MAX_SOURCE_CHARACTERS = 30_000;
export const BRIEFING_GENERATION_MAX_SERIALIZED_SOURCE_CHARACTERS = 40_000;
export const BRIEFING_GENERATION_STALE_MINUTES = 10;
export const BRIEFING_GENERATION_PROMPT_VERSION = "briefing-generation-v1";
export const BRIEFING_GENERATION_SCHEMA_VERSION = "briefing-draft-v1";

export const briefingTopics = [
  "Business & Startups",
  "Global Economy",
  "US & Canada",
  "Finance & Funding",
  "AI & Technology",
  "Marketing & SEO",
  "Business Opportunities",
] as const;

export type BriefingTopic = (typeof briefingTopics)[number];

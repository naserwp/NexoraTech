export const briefingCategories = [
  "Business & Startups",
  "Global Economy",
  "US & Canada",
  "Finance & Funding",
  "AI & Technology",
  "Marketing & SEO",
  "Business Opportunities",
] as const;

export type BriefingCategory = (typeof briefingCategories)[number];

export type BriefingItem = {
  title: string;
  category: BriefingCategory;
  source: string;
  sourceUrl: string;
  publicationDate: string;
  eventDate: string;
  summary: string;
  whyItMatters: string;
  verification: "Demo — not verified" | "Verified";
};

export type DailyBriefing = {
  slug: string;
  title: string;
  date: string;
  isDemo: boolean;
  introduction: string;
  actionableIdeas: readonly string[];
  items: readonly BriefingItem[];
};

export const briefings: readonly DailyBriefing[] = [
  {
    slug: "demo-briefing",
    title: "Daily Business Briefing — Demonstration",
    date: "2026-08-03",
    isDemo: true,
    introduction:
      "This demonstration shows the intended briefing structure. Its entries are interface examples, not current news, and must not be treated as published reporting.",
    actionableIdeas: [
      "Define a human source-verification checklist before automation is introduced.",
      "Separate an event date from an article publication date in every record.",
      "Require a working source URL before any briefing item can be marked verified.",
    ],
    items: [
      {
        title: "Demonstration entry for the future source-verification workflow",
        category: "AI & Technology",
        source: "Example source placeholder",
        sourceUrl: "https://example.com/",
        publicationDate: "2026-08-03",
        eventDate: "2026-08-03",
        summary:
          "This sample text demonstrates where a concise, source-based summary will appear after a real article has been reviewed.",
        whyItMatters:
          "It illustrates the editorial fields and verification status required before future AI-assisted briefing content is published.",
        verification: "Demo — not verified",
      },
    ],
  },
] as const;

export function getBriefing(slug: string) {
  return briefings.find((briefing) => briefing.slug === slug);
}

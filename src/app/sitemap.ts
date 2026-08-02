import type { MetadataRoute } from "next";
import { briefings } from "@/data/briefings";
import { experiences } from "@/data/experience";
import { projects } from "@/data/projects";

const siteUrl = "https://nexoratech.pro.bd";

export default function sitemap(): MetadataRoute.Sitemap {
  const staticRoutes = [
    "",
    "/projects",
    "/experience",
    "/briefing",
    "/briefing/archive",
    "/about",
    "/contact",
    "/privacy-policy",
    "/terms",
  ];

  return [
    ...staticRoutes.map((route) => ({
      url: `${siteUrl}${route}`,
      lastModified: new Date(),
      changeFrequency: route === "" ? "weekly" as const : "monthly" as const,
      priority: route === "" ? 1 : 0.7,
    })),
    ...projects.map((project) => ({
      url: `${siteUrl}/projects/${project.slug}`,
      lastModified: new Date(project.lastUpdated),
      changeFrequency: "monthly" as const,
      priority: 0.6,
    })),
    ...experiences.map((experience) => ({
      url: `${siteUrl}/experience/${experience.slug}`,
      lastModified: new Date("2026-08-03"),
      changeFrequency: "yearly" as const,
      priority: 0.5,
    })),
    ...briefings.map((briefing) => ({
      url: `${siteUrl}/briefing/${briefing.slug}`,
      lastModified: new Date(briefing.date),
      changeFrequency: "never" as const,
      priority: briefing.isDemo ? 0.2 : 0.6,
    })),
  ];
}

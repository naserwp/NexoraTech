import type { MetadataRoute } from "next";
import { getPublishedArticles } from "@/lib/articles/public";
import { getPublishedBriefings } from "@/lib/briefings/public";
import { getPublicExperiences } from "@/lib/experience/public";
import { getPublicProjects } from "@/lib/projects/public";

const siteUrl = "https://nexora-tech-ebon.vercel.app";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [projects, experiences, briefings, articles] = await Promise.all([getPublicProjects(), getPublicExperiences(), getPublishedBriefings(), getPublishedArticles()]);
  const staticRoutes = [
    "",
    "/projects",
    "/experience",
    "/briefing",
    "/briefing/archive",
    "/articles",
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
    ...briefings.filter((briefing) => !briefing.isDemo).map((briefing) => ({
      url: `${siteUrl}/briefing/${briefing.slug}`,
      lastModified: new Date(briefing.date),
      changeFrequency: "never" as const,
      priority: 0.6,
    })),
    ...articles.map((article) => ({ url: `${siteUrl}/articles/${article.slug}`, lastModified: new Date(article.published_at!), changeFrequency: "monthly" as const, priority: 0.6 })),
  ];
}

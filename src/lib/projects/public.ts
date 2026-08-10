import "server-only";

import {
  projects as approvedLocalProjects,
  type NexoraProject,
  type ProjectRoadmapItem,
  type ProjectStatus,
} from "@/data/projects";
import { createPublicServerSupabaseClient } from "@/lib/supabase/public-server";

const statusLabels = {
  idea: "Idea",
  research: "Research",
  planning: "Planning",
  in_development: "In Development",
  prototype: "Prototype",
  live: "Live",
} as const satisfies Record<string, ProjectStatus>;

const roadmapLabels = {
  planned: "Planned",
  active: "Active",
  complete: "Complete",
} as const;

const projectAccents = ["#7C3AED", "#2563EB", "#22D3EE", "#F97316", "#C084FC"];

function projectAccent(slug: string) {
  const index = [...slug].reduce((total, character) => {
    return (total + character.charCodeAt(0)) % projectAccents.length;
  }, 0);
  return projectAccents[index];
}

function parseRoadmap(value: unknown): ProjectRoadmapItem[] {
  if (!Array.isArray(value)) return [];

  return value.flatMap((item) => {
    if (!item || typeof item !== "object") return [];
    const record = item as Record<string, unknown>;
    const state = String(record.state ?? "").toLowerCase();
    if (
      typeof record.phase !== "string" ||
      typeof record.description !== "string" ||
      !(state in roadmapLabels)
    ) {
      return [];
    }

    return [
      {
        phase: record.phase,
        state: roadmapLabels[state as keyof typeof roadmapLabels],
        description: record.description,
      },
    ];
  });
}

async function getPublishedDatabaseProjects(): Promise<NexoraProject[]> {
  const supabase = createPublicServerSupabaseClient();
  if (!supabase) return [];

  const { data, error } = await supabase
    .from("projects")
    .select(
      "id, slug, title, status, category, summary, overview, problem_or_opportunity, proposed_solution, planned_features, technology_plan, current_progress, roadmap, naser_role, last_updated, seo_title, seo_description, canonical_url, open_graph_title, open_graph_description, twitter_title, twitter_description, cover_media_id",
    )
    .eq("publication_status", "published")
    .lte("published_at", new Date().toISOString())
    .order("published_at", { ascending: false });

  if (error || !data) return [];

  return data.flatMap((project) => {
    if (!(project.status in statusLabels)) return [];

    return [
      {
        id: project.id,
        coverMediaId: project.cover_media_id,
        slug: project.slug,
        title: project.title,
        status: statusLabels[project.status as keyof typeof statusLabels],
        category: project.category,
        summary: project.summary,
        overview: project.overview,
        opportunity: project.problem_or_opportunity,
        proposedSolution: project.proposed_solution,
        plannedFeatures: project.planned_features ?? [],
        technologyPlan: project.technology_plan ?? [],
        currentProgress: project.current_progress ?? [],
        roadmap: parseRoadmap(project.roadmap),
        role: project.naser_role,
        lastUpdated: project.last_updated,
        accent: projectAccent(project.slug),
        seoTitle: project.seo_title, seoDescription: project.seo_description, canonicalUrl: project.canonical_url,
        openGraphTitle: project.open_graph_title, openGraphDescription: project.open_graph_description,
        twitterTitle: project.twitter_title, twitterDescription: project.twitter_description,
      },
    ];
  });
}

export async function getPublicProjects(): Promise<readonly NexoraProject[]> {
  const databaseProjects = await getPublishedDatabaseProjects();
  if (databaseProjects.length === 0) return approvedLocalProjects;

  const merged = new Map(
    approvedLocalProjects.map((project) => [project.slug, project]),
  );
  for (const project of databaseProjects) merged.set(project.slug, project);
  return [...merged.values()];
}

export async function getPublicProject(slug: string) {
  const projects = await getPublicProjects();
  return projects.find((project) => project.slug === slug);
}

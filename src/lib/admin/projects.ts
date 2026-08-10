import "server-only";

import {
  projectPublicationValues,
  projectStageValues,
  type ProjectActionState,
  type ProjectFormField,
  type ProjectFormValues,
  type ProjectPublicationValue,
  type ProjectStageValue,
} from "@/data/project-admin";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export type ProjectRoadmapRecord = {
  phase: string;
  state: "planned" | "active" | "complete";
  description: string;
};

export type AdminProjectListItem = {
  id: string;
  title: string;
  slug: string;
  category: string;
  status: ProjectStageValue;
  publicationStatus: ProjectPublicationValue | "review" | "scheduled" | "archived";
  lastUpdated: string;
  updatedAt: string;
  publishedAt: string | null;
};

export type AdminProjectRecord = AdminProjectListItem & {
  summary: string;
  overview: string;
  problemOrOpportunity: string;
  proposedSolution: string;
  plannedFeatures: string[];
  technologyPlan: string[];
  currentProgress: string[];
  roadmap: ProjectRoadmapRecord[];
  naserRole: string;
  seoTitle: string | null;
  seoDescription: string | null;
  canonicalUrl: string | null;
  openGraphTitle: string | null;
  openGraphDescription: string | null;
  twitterTitle: string | null;
  twitterDescription: string | null;
};

export type AdminProjectFilters = {
  search: string;
  stage: ProjectStageValue | "";
  publication: ProjectPublicationValue | "";
};

export type AdminProjectListResult = {
  projects: AdminProjectListItem[];
  unavailable: boolean;
};

type ProjectWritePayload = {
  title: string;
  slug: string;
  summary: string;
  overview: string;
  category: string;
  status: ProjectStageValue;
  problem_or_opportunity: string;
  proposed_solution: string;
  planned_features: string[];
  technology_plan: string[];
  current_progress: string[];
  roadmap: ProjectRoadmapRecord[];
  naser_role: string;
  last_updated: string;
  seo_title: string | null;
  seo_description: string | null;
  canonical_url: string | null;
  open_graph_title: string | null;
  open_graph_description: string | null;
  twitter_title: string | null;
  twitter_description: string | null;
};

type ValidationResult =
  | { ok: true; payload: ProjectWritePayload }
  | { ok: false; state: ProjectActionState };

const uuidPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const isoDatePattern = /^\d{4}-\d{2}-\d{2}$/;

export function isProjectIdentifier(value: string) {
  return uuidPattern.test(value);
}

function formString(formData: FormData, field: ProjectFormField) {
  const value = formData.get(field);
  return typeof value === "string" ? value.trim() : "";
}

function validateRequiredText(
  value: string,
  field: ProjectFormField,
  label: string,
  maximum: number,
  errors: Partial<Record<ProjectFormField, string>>,
) {
  if (!value) {
    errors[field] = `${label} is required.`;
  } else if (value.length > maximum) {
    errors[field] = `${label} must be ${maximum} characters or fewer.`;
  }
}

function parseList(
  value: string,
  field: ProjectFormField,
  errors: Partial<Record<ProjectFormField, string>>,
) {
  const items = value
    .split(/\r?\n/)
    .map((item) => item.trim())
    .filter(Boolean);

  if (items.length > 50) {
    errors[field] = "Use no more than 50 items.";
  } else if (items.some((item) => item.length > 500)) {
    errors[field] = "Each item must be 500 characters or fewer.";
  }

  return items;
}

function parseRoadmap(
  value: string,
  errors: Partial<Record<ProjectFormField, string>>,
) {
  const lines = value
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  if (lines.length > 20) {
    errors.roadmap = "Use no more than 20 roadmap items.";
    return [];
  }

  const roadmap: ProjectRoadmapRecord[] = [];
  for (const line of lines) {
    const [phase, rawState, description, ...extra] = line
      .split("|")
      .map((part) => part.trim());
    const state = rawState?.toLowerCase();

    if (
      extra.length > 0 ||
      !phase ||
      !description ||
      !["planned", "active", "complete"].includes(state)
    ) {
      errors.roadmap =
        "Use one item per line: Phase | Planned, Active, or Complete | Description.";
      return [];
    }

    if (phase.length > 120 || description.length > 1000) {
      errors.roadmap =
        "Roadmap phases must be 120 characters or fewer and descriptions 1,000 or fewer.";
      return [];
    }

    roadmap.push({
      phase,
      state: state as ProjectRoadmapRecord["state"],
      description,
    });
  }

  return roadmap;
}

function isValidIsoDate(value: string) {
  if (!isoDatePattern.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(parsed.valueOf()) && parsed.toISOString().slice(0, 10) === value;
}

export function validateProjectForm(formData: FormData): ValidationResult {
  const errors: Partial<Record<ProjectFormField, string>> = {};
  const values: ProjectFormValues = {
    title: formString(formData, "title"),
    slug: formString(formData, "slug").toLowerCase(),
    summary: formString(formData, "summary"),
    overview: formString(formData, "overview"),
    category: formString(formData, "category"),
    status: formString(formData, "status") as ProjectStageValue,
    problemOrOpportunity: formString(formData, "problemOrOpportunity"),
    proposedSolution: formString(formData, "proposedSolution"),
    plannedFeatures: formString(formData, "plannedFeatures"),
    technologyPlan: formString(formData, "technologyPlan"),
    currentProgress: formString(formData, "currentProgress"),
    roadmap: formString(formData, "roadmap"),
    naserRole: formString(formData, "naserRole"),
    lastUpdated: formString(formData, "lastUpdated"),
    seoTitle: formString(formData, "seoTitle"),
    seoDescription: formString(formData, "seoDescription"),
    canonicalUrl: formString(formData, "canonicalUrl"),
    openGraphTitle: formString(formData, "openGraphTitle"),
    openGraphDescription: formString(formData, "openGraphDescription"),
    twitterTitle: formString(formData, "twitterTitle"),
    twitterDescription: formString(formData, "twitterDescription"),
  };

  validateRequiredText(values.title, "title", "Title", 160, errors);
  validateRequiredText(values.summary, "summary", "Summary", 500, errors);
  validateRequiredText(values.overview, "overview", "Overview", 10000, errors);
  validateRequiredText(values.category, "category", "Category", 120, errors);
  validateRequiredText(
    values.problemOrOpportunity,
    "problemOrOpportunity",
    "Problem or opportunity",
    10000,
    errors,
  );
  validateRequiredText(
    values.proposedSolution,
    "proposedSolution",
    "Proposed solution",
    10000,
    errors,
  );
  validateRequiredText(values.naserRole, "naserRole", "Naser's role", 2000, errors);

  if (!values.slug) {
    errors.slug = "Slug is required.";
  } else if (values.slug.length > 180 || !slugPattern.test(values.slug)) {
    errors.slug =
      "Use lowercase letters, numbers, and single hyphens only (maximum 180 characters).";
  }

  if (!projectStageValues.includes(values.status)) {
    errors.status = "Select a valid project stage.";
  }

  if (!isValidIsoDate(values.lastUpdated)) {
    errors.lastUpdated = "Enter a valid date in YYYY-MM-DD format.";
  }

  if (values.seoTitle.length > 70) {
    errors.seoTitle = "SEO title must be 70 characters or fewer.";
  }
  if (values.seoDescription.length > 170) {
    errors.seoDescription = "SEO description must be 170 characters or fewer.";
  }
  if (values.canonicalUrl && (!values.canonicalUrl.startsWith("https://") || values.canonicalUrl.length > 2048)) errors.canonicalUrl = "Use a valid HTTPS URL.";
  if (values.openGraphTitle.length > 95) errors.openGraphTitle = "Use no more than 95 characters.";
  if (values.openGraphDescription.length > 300) errors.openGraphDescription = "Use no more than 300 characters.";
  if (values.twitterTitle.length > 70) errors.twitterTitle = "Use no more than 70 characters.";
  if (values.twitterDescription.length > 200) errors.twitterDescription = "Use no more than 200 characters.";

  const plannedFeatures = parseList(values.plannedFeatures, "plannedFeatures", errors);
  const technologyPlan = parseList(values.technologyPlan, "technologyPlan", errors);
  const currentProgress = parseList(values.currentProgress, "currentProgress", errors);
  const roadmap = parseRoadmap(values.roadmap, errors);

  if (Object.keys(errors).length > 0) {
    return {
      ok: false,
      state: {
        status: "error",
        message: "Review the highlighted fields and try again.",
        fieldErrors: errors,
      },
    };
  }

  return {
    ok: true,
    payload: {
      title: values.title,
      slug: values.slug,
      summary: values.summary,
      overview: values.overview,
      category: values.category,
      status: values.status,
      problem_or_opportunity: values.problemOrOpportunity,
      proposed_solution: values.proposedSolution,
      planned_features: plannedFeatures,
      technology_plan: technologyPlan,
      current_progress: currentProgress,
      roadmap,
      naser_role: values.naserRole,
      last_updated: values.lastUpdated,
      seo_title: values.seoTitle || null,
      seo_description: values.seoDescription || null,
      canonical_url: values.canonicalUrl || null,
      open_graph_title: values.openGraphTitle || null,
      open_graph_description: values.openGraphDescription || null,
      twitter_title: values.twitterTitle || null,
      twitter_description: values.twitterDescription || null,
    },
  };
}

export async function getAdminProjects(
  filters: AdminProjectFilters,
): Promise<AdminProjectListResult> {
  const supabase = await createServerSupabaseClient();
  if (!supabase) return { projects: [], unavailable: true };

  let query = supabase
    .from("projects")
    .select(
      "id, title, slug, category, status, publication_status, last_updated, updated_at, published_at",
    )
    .order("updated_at", { ascending: false });

  if (filters.stage) query = query.eq("status", filters.stage);
  if (filters.publication) {
    query = query.eq("publication_status", filters.publication);
  }

  const { data, error } = await query;
  if (error) return { projects: [], unavailable: true };

  const search = filters.search.toLocaleLowerCase();
  const projects = (data ?? [])
    .filter((project) => {
      if (!search) return true;
      return [project.title, project.slug, project.category].some((value) =>
        value.toLocaleLowerCase().includes(search),
      );
    })
    .map((project) => ({
      id: project.id,
      title: project.title,
      slug: project.slug,
      category: project.category,
      status: project.status as ProjectStageValue,
      publicationStatus: project.publication_status as AdminProjectListItem["publicationStatus"],
      lastUpdated: project.last_updated,
      updatedAt: project.updated_at,
      publishedAt: project.published_at,
    }));

  return { projects, unavailable: false };
}

export async function getAdminProject(
  projectId: string,
): Promise<AdminProjectRecord | null> {
  if (!isProjectIdentifier(projectId)) return null;
  const supabase = await createServerSupabaseClient();
  if (!supabase) return null;

  const { data, error } = await supabase
    .from("projects")
    .select(
      "id, title, slug, summary, overview, category, status, problem_or_opportunity, proposed_solution, planned_features, technology_plan, current_progress, roadmap, naser_role, last_updated, publication_status, published_at, seo_title, seo_description, canonical_url, open_graph_title, open_graph_description, twitter_title, twitter_description, updated_at",
    )
    .eq("id", projectId)
    .maybeSingle();

  if (error || !data) return null;

  return {
    id: data.id,
    title: data.title,
    slug: data.slug,
    summary: data.summary,
    overview: data.overview,
    category: data.category,
    status: data.status as ProjectStageValue,
    problemOrOpportunity: data.problem_or_opportunity,
    proposedSolution: data.proposed_solution,
    plannedFeatures: data.planned_features ?? [],
    technologyPlan: data.technology_plan ?? [],
    currentProgress: data.current_progress ?? [],
    roadmap: Array.isArray(data.roadmap)
      ? (data.roadmap as ProjectRoadmapRecord[])
      : [],
    naserRole: data.naser_role,
    lastUpdated: data.last_updated,
    publicationStatus:
      data.publication_status as AdminProjectRecord["publicationStatus"],
    publishedAt: data.published_at,
    seoTitle: data.seo_title,
    seoDescription: data.seo_description,
    canonicalUrl: data.canonical_url,
    openGraphTitle: data.open_graph_title,
    openGraphDescription: data.open_graph_description,
    twitterTitle: data.twitter_title,
    twitterDescription: data.twitter_description,
    updatedAt: data.updated_at,
  };
}

export function projectRecordToFormValues(
  project: AdminProjectRecord,
): ProjectFormValues {
  return {
    title: project.title,
    slug: project.slug,
    summary: project.summary,
    overview: project.overview,
    category: project.category,
    status: project.status,
    problemOrOpportunity: project.problemOrOpportunity,
    proposedSolution: project.proposedSolution,
    plannedFeatures: project.plannedFeatures.join("\n"),
    technologyPlan: project.technologyPlan.join("\n"),
    currentProgress: project.currentProgress.join("\n"),
    roadmap: project.roadmap
      .map(
        (item) =>
          `${item.phase} | ${item.state[0].toUpperCase()}${item.state.slice(1)} | ${item.description}`,
      )
      .join("\n"),
    naserRole: project.naserRole,
    lastUpdated: project.lastUpdated,
    seoTitle: project.seoTitle ?? "",
    seoDescription: project.seoDescription ?? "",
    canonicalUrl: project.canonicalUrl ?? "",
    openGraphTitle: project.openGraphTitle ?? "",
    openGraphDescription: project.openGraphDescription ?? "",
    twitterTitle: project.twitterTitle ?? "",
    twitterDescription: project.twitterDescription ?? "",
  };
}

export function normalizeProjectFilters(values: {
  search?: string;
  stage?: string;
  publication?: string;
}): AdminProjectFilters {
  const search = values.search?.trim().slice(0, 160) ?? "";
  const stage = projectStageValues.includes(values.stage as ProjectStageValue)
    ? (values.stage as ProjectStageValue)
    : "";
  const publication = projectPublicationValues.includes(
    values.publication as ProjectPublicationValue,
  )
    ? (values.publication as ProjectPublicationValue)
    : "";

  return { search, stage, publication };
}

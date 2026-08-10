export const projectStageValues = [
  "idea",
  "research",
  "planning",
  "in_development",
  "prototype",
  "live",
] as const;

export type ProjectStageValue = (typeof projectStageValues)[number];

export const projectStageLabels: Record<ProjectStageValue, string> = {
  idea: "Idea",
  research: "Research",
  planning: "Planning",
  in_development: "In Development",
  prototype: "Prototype",
  live: "Live",
};

export const projectPublicationValues = ["draft", "published"] as const;
export type ProjectPublicationValue =
  (typeof projectPublicationValues)[number];

export type ProjectFormValues = {
  title: string;
  slug: string;
  summary: string;
  overview: string;
  category: string;
  status: ProjectStageValue;
  problemOrOpportunity: string;
  proposedSolution: string;
  plannedFeatures: string;
  technologyPlan: string;
  currentProgress: string;
  roadmap: string;
  naserRole: string;
  lastUpdated: string;
  seoTitle: string;
  seoDescription: string;
  canonicalUrl: string;
  openGraphTitle: string;
  openGraphDescription: string;
  twitterTitle: string;
  twitterDescription: string;
};

export type ProjectFormField = keyof ProjectFormValues;

export type ProjectActionState = {
  status: "idle" | "error";
  message: string;
  fieldErrors: Partial<Record<ProjectFormField, string>>;
};

export const initialProjectActionState: ProjectActionState = {
  status: "idle",
  message: "",
  fieldErrors: {},
};

export const emptyProjectFormValues: ProjectFormValues = {
  title: "",
  slug: "",
  summary: "",
  overview: "",
  category: "",
  status: "idea",
  problemOrOpportunity: "",
  proposedSolution: "",
  plannedFeatures: "",
  technologyPlan: "",
  currentProgress: "",
  roadmap: "",
  naserRole: "",
  lastUpdated: "",
  seoTitle: "",
  seoDescription: "",
  canonicalUrl: "",
  openGraphTitle: "",
  openGraphDescription: "",
  twitterTitle: "",
  twitterDescription: "",
};

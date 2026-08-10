export const projectStatuses = [
  "Idea",
  "Research",
  "Planning",
  "In Development",
  "Prototype",
  "Live",
] as const;

export type ProjectStatus = (typeof projectStatuses)[number];

export type ProjectRoadmapItem = {
  phase: string;
  state: "Planned" | "Active" | "Complete";
  description: string;
};

export type NexoraProject = {
  id?: string;
  coverMediaId?: string | null;
  slug: string;
  title: string;
  status: ProjectStatus;
  category: string;
  summary: string;
  overview: string;
  opportunity: string;
  proposedSolution: string;
  plannedFeatures: readonly string[];
  technologyPlan: readonly string[];
  currentProgress: readonly string[];
  roadmap: readonly ProjectRoadmapItem[];
  role: string;
  lastUpdated: string;
  accent: string;
  seoTitle?: string | null;
  seoDescription?: string | null;
  canonicalUrl?: string | null;
  openGraphTitle?: string | null;
  openGraphDescription?: string | null;
  twitterTitle?: string | null;
  twitterDescription?: string | null;
};

export const projects: readonly NexoraProject[] = [
  {
    slug: "ai-business-call-assistant",
    title: "AI Business Call Assistant",
    status: "Research",
    category: "AI-powered business communication",
    summary: "A NexoraTech concept for helping small teams organize inbound calls, follow-up and appointment requests.",
    overview:
      "This research project explores how an AI-assisted communication workflow could help a business handle routine call intake without losing the context needed for human follow-up.",
    opportunity:
      "Small teams can miss calls while serving customers or completing operational work. The opportunity is to make intake more consistent while keeping escalation and accountability clear.",
    proposedSolution:
      "A configurable assistant concept that captures intent, records structured notes, routes urgent requests and prepares follow-up actions for a human operator.",
    plannedFeatures: [
      "Structured call-intent capture",
      "Appointment-request workflow",
      "Human escalation rules",
      "Follow-up task summaries",
      "Consent and disclosure controls",
    ],
    technologyPlan: ["Next.js management interface", "Server-side AI gateway", "Telephony provider evaluation", "Audit-friendly event records"],
    currentProgress: ["Problem definition documented", "Privacy and provider requirements under research"],
    roadmap: [
      { phase: "Research", state: "Active", description: "Validate workflows, privacy requirements and provider constraints." },
      { phase: "Prototype", state: "Planned", description: "Build a limited internal call-intake demonstration." },
      { phase: "Evaluation", state: "Planned", description: "Test accuracy, escalation and operational usefulness." },
    ],
    role: "Naser is leading the concept research, workflow definition and product planning.",
    lastUpdated: "2026-08-03",
    accent: "#7C3AED",
  },
  {
    slug: "operations-automation-workspace",
    title: "Operations Automation Workspace",
    status: "Planning",
    category: "Business automation systems",
    summary: "A modular workspace concept for organizing repeatable business tasks, handoffs and operational checks.",
    overview:
      "This NexoraTech-owned concept brings recurring operational workflows into one structured workspace with clear ownership and review points.",
    opportunity:
      "Important operational work is often scattered across messages, documents and individual memory. A shared workflow can improve visibility without pretending every decision should be automated.",
    proposedSolution:
      "A dashboard that combines workflow templates, task states, human approvals and concise operational summaries.",
    plannedFeatures: ["Reusable workflow templates", "Assignment and review states", "Human approval checkpoints", "Operational notes", "Activity summaries"],
    technologyPlan: ["Next.js", "TypeScript", "Postgres when persistence is approved", "Workflow integration layer"],
    currentProgress: ["Primary workflow categories outlined", "Data model planning in progress"],
    roadmap: [
      { phase: "Planning", state: "Active", description: "Define the first workflow and permission model." },
      { phase: "Interface prototype", state: "Planned", description: "Create the workspace and review-state UI." },
      { phase: "Integration review", state: "Planned", description: "Evaluate safe connections to approved business tools." },
    ],
    role: "Naser is defining the product scope, operational model and implementation priorities.",
    lastUpdated: "2026-08-03",
    accent: "#2563EB",
  },
  {
    slug: "daily-business-briefing",
    title: "Daily Business Briefing",
    status: "In Development",
    category: "Business intelligence and research",
    summary: "A source-first briefing format for turning verified business, finance and technology news into practical daily context.",
    overview:
      "The briefing foundation organizes source details, dates, categories, concise summaries and a clear explanation of why each verified item matters.",
    opportunity:
      "Business information moves quickly, but unsourced summaries can create more noise than clarity. The opportunity is a disciplined briefing workflow where verification is part of publication.",
    proposedSolution:
      "A daily briefing page and archive designed around transparent sources, event dates and human review before publication.",
    plannedFeatures: ["Daily briefing archive", "Source and event-date fields", "Category filtering", "Verification state", "Actionable idea notes"],
    technologyPlan: ["Next.js static foundation", "Typed briefing records", "Future scheduled server workflow", "Future editorial database"],
    currentProgress: ["Responsive page foundation built", "Typed briefing model established", "Demo record clearly labeled"],
    roadmap: [
      { phase: "Foundation", state: "Complete", description: "Create the public briefing layout and typed data contract." },
      { phase: "Editorial workflow", state: "Planned", description: "Define sourcing, verification and approval steps." },
      { phase: "Automation", state: "Planned", description: "Add scheduled collection only after source and security review." },
    ],
    role: "Naser is defining the editorial priorities, verification standard and product direction.",
    lastUpdated: "2026-08-03",
    accent: "#22D3EE",
  },
  {
    slug: "product-planning-studio",
    title: "Product Planning Studio",
    status: "Idea",
    category: "Product strategy",
    summary: "A guided planning concept for documenting product assumptions, requirements, risks and delivery decisions.",
    overview:
      "This early concept explores a structured environment for turning an unorganized product idea into a reviewable plan.",
    opportunity:
      "Teams can begin implementation before assumptions, ownership and constraints are clear. A lightweight planning system could make those decisions visible earlier.",
    proposedSolution:
      "A guided workspace for problem definition, requirements, delivery phases, risk notes and decision history.",
    plannedFeatures: ["Problem framing", "Requirement mapping", "Risk register", "Milestone planning", "Decision log"],
    technologyPlan: ["Web application research", "Typed planning templates", "Exportable project brief"],
    currentProgress: ["Initial concept documented"],
    roadmap: [
      { phase: "Discovery", state: "Planned", description: "Interview potential users and compare current planning workflows." },
      { phase: "Prototype", state: "Planned", description: "Test a small guided product brief." },
    ],
    role: "Naser is the concept owner and will lead discovery and product planning.",
    lastUpdated: "2026-08-03",
    accent: "#F97316",
  },
  {
    slug: "marketing-workflow-studio",
    title: "Marketing Workflow Studio",
    status: "Planning",
    category: "Marketing and CRM automation",
    summary: "A planning concept for coordinated campaigns, CRM handoffs and repeatable content operations.",
    overview:
      "This project explores how a small team could document campaign steps, organize approvals and connect customer follow-up without creating an overly complex system.",
    opportunity:
      "Marketing tasks often cross content, websites, customer records and follow-up. Clear workflows can reduce dropped handoffs and make responsibilities visible.",
    proposedSolution:
      "A focused workspace for campaign checklists, approval stages, CRM task creation and performance-review notes.",
    plannedFeatures: ["Campaign workflow templates", "Approval checkpoints", "CRM handoff notes", "Content calendar view", "Review checklist"],
    technologyPlan: ["Next.js interface", "Future CRM adapters", "Server-side workflow actions", "Role-based access when persistence is added"],
    currentProgress: ["Use cases grouped", "Integration boundaries being documented"],
    roadmap: [
      { phase: "Workflow mapping", state: "Active", description: "Document the first campaign and follow-up workflow." },
      { phase: "Prototype", state: "Planned", description: "Create a focused campaign workspace." },
    ],
    role: "Naser is leading workflow design and product planning.",
    lastUpdated: "2026-08-03",
    accent: "#C084FC",
  },
] as const;

export function getProject(slug: string) {
  return projects.find((project) => project.slug === slug);
}

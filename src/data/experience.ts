export type IndustryExperience = {
  slug: string;
  title: string;
  industry: string;
  summary: string;
  businessChallenge: string;
  responsibilities: readonly string[];
  planningAdministration: readonly string[];
  teamManagement: readonly string[];
  payrollAccounting: readonly string[];
  paymentOperations: readonly string[];
  technicalLeadership: readonly string[];
  automationContribution: readonly string[];
  skillsTools: readonly string[];
  contributionLabels: readonly string[];
  seoTitle?: string | null;
  seoDescription?: string | null;
  canonicalUrl?: string | null;
  openGraphTitle?: string | null;
  openGraphDescription?: string | null;
  twitterTitle?: string | null;
  twitterDescription?: string | null;
  publishedAt?: string | null;
};

export const experiences: readonly IndustryExperience[] = [
  {
    slug: "financial-technology-operations",
    title: "Financial Technology & Business Operations",
    industry: "Business credit and financial technology",
    summary: "An anonymized view of operational, administrative and product responsibilities in financial-technology environments.",
    businessChallenge: "Coordinate complex platform, customer-support and business processes while maintaining clear ownership across technical and administrative work.",
    responsibilities: ["Coordinated cross-functional priorities", "Managed recurring operational processes", "Supported product and platform planning"],
    planningAdministration: ["Prepared implementation plans", "Organized administrative workflows", "Maintained operational follow-up"],
    teamManagement: ["Coordinated developer tasks", "Clarified requirements and priorities", "Supported delivery reviews"],
    payrollAccounting: ["Coordinated payroll administration", "Supported accounting-document workflows", "Organized recurring financial-operation checks"],
    paymentOperations: ["Managed payment-operation follow-up", "Coordinated merchant-platform administration", "Documented payment workflow requirements"],
    technicalLeadership: ["Translated business needs into technical tasks", "Reviewed platform priorities", "Coordinated implementation"],
    automationContribution: ["Designed repeatable workflow concepts", "Identified manual handoffs suitable for automation", "Planned human review checkpoints"],
    skillsTools: ["Product planning", "Technical operations", "Payment platforms", "Workflow design", "Team coordination"],
    contributionLabels: ["Led planning", "Managed operations", "Coordinated development"],
  },
  {
    slug: "saas-platform-leadership",
    title: "SaaS Platform & Technical Leadership",
    industry: "SaaS platform operations",
    summary: "An anonymized case foundation covering product planning, technical coordination and ongoing platform operations.",
    businessChallenge: "Keep product priorities, development work and business operations aligned as platform requirements evolve.",
    responsibilities: ["Defined implementation priorities", "Connected operational needs to platform work", "Managed ongoing technical follow-up"],
    planningAdministration: ["Documented requirements", "Structured delivery phases", "Maintained decision and action records"],
    teamManagement: ["Assigned and reviewed development tasks", "Coordinated specialists", "Supported issue triage"],
    payrollAccounting: ["Supported administrative coordination", "Maintained operational schedules", "Coordinated recurring team administration"],
    paymentOperations: ["Reviewed subscription and payment workflows", "Coordinated merchant-operation requirements"],
    technicalLeadership: ["Provided CTO-level planning", "Coordinated architecture discussions", "Managed implementation priorities"],
    automationContribution: ["Mapped internal workflows", "Planned system connections", "Introduced repeatable review steps"],
    skillsTools: ["SaaS operations", "Product strategy", "Developer management", "Requirements planning", "Web platforms"],
    contributionLabels: ["Led planning", "Coordinated development", "Ongoing involvement"],
  },
  {
    slug: "commerce-retail-technology",
    title: "Commerce & Retail Technology Operations",
    industry: "E-commerce and luxury retail",
    summary: "An anonymized view of website, commerce, payment and marketing-operation responsibilities.",
    businessChallenge: "Coordinate a reliable digital commerce experience across product presentation, checkout, operations and customer follow-up.",
    responsibilities: ["Supported commerce-platform planning", "Coordinated website improvements", "Managed operational follow-up"],
    planningAdministration: ["Organized implementation requirements", "Coordinated content and catalog tasks", "Maintained operational checklists"],
    teamManagement: ["Coordinated developers and specialists", "Reviewed implementation work", "Clarified priorities"],
    payrollAccounting: ["Supported administrative record coordination", "Organized recurring business-operation tasks"],
    paymentOperations: ["Managed merchant-platform coordination", "Reviewed checkout and payment operations", "Supported transaction workflow administration"],
    technicalLeadership: ["Directed website and platform priorities", "Coordinated technical problem-solving", "Managed implementation"],
    automationContribution: ["Planned marketing and customer-workflow automation", "Documented system handoffs"],
    skillsTools: ["E-commerce operations", "Website development", "Merchant platforms", "Marketing operations", "Project management"],
    contributionLabels: ["Managed implementation", "Managed operations", "Designed workflow"],
  },
  {
    slug: "marketing-crm-automation",
    title: "Marketing & CRM Automation",
    industry: "Marketing technology and business operations",
    summary: "An anonymized foundation describing campaign operations, CRM workflows and automation planning.",
    businessChallenge: "Keep marketing execution, customer records and follow-up processes connected and reviewable.",
    responsibilities: ["Planned marketing workflows", "Coordinated website and CRM tasks", "Managed operational follow-up"],
    planningAdministration: ["Maintained campaign plans", "Organized workflow documentation", "Coordinated recurring schedules"],
    teamManagement: ["Assigned implementation tasks", "Coordinated marketing and technical contributors"],
    payrollAccounting: ["Supported team administration", "Coordinated operational documentation"],
    paymentOperations: ["Supported customer payment-process coordination where relevant", "Documented merchant workflow dependencies"],
    technicalLeadership: ["Connected campaign requirements to platform work", "Coordinated website implementation"],
    automationContribution: ["Designed CRM handoffs", "Planned automated task creation", "Maintained human approval stages"],
    skillsTools: ["CRM operations", "Marketing automation", "Website platforms", "Workflow design", "Team coordination"],
    contributionLabels: ["Designed workflow", "Coordinated development", "Managed implementation"],
  },
] as const;

export function getExperience(slug: string) {
  return experiences.find((experience) => experience.slug === slug);
}

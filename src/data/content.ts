export type ProjectStatus = "Live" | "In Development" | "Prototype" | "Concept" | "Ongoing";

export type Project = {
  name: string;
  category: string;
  filter: "AI & Automation" | "Business Platforms" | "Web & Mobile" | "E-commerce" | "Experiments";
  description: string;
  status: ProjectStatus;
  tags: readonly string[];
  accent: string;
};

export const navigation = [
  { label: "Home", href: "#home" },
  { label: "Projects", href: "#projects" },
  { label: "Ideas & Blog", href: "#ideas" },
  { label: "Reviews", href: "#reviews" },
  { label: "Coupons", href: "#coupons" },
  { label: "Careers", href: "#careers" },
  { label: "About", href: "#about" },
] as const;

export const projects: readonly Project[] = [
  {
    name: "Myndy.ai",
    category: "AI Business Communication",
    filter: "AI & Automation",
    description:
      "AI business phone and virtual receptionist for calls, lead qualification, booking and follow-up.",
    status: "In Development",
    tags: ["AI", "Voice", "Automation"],
    accent: "#7C3AED",
  },
  {
    name: "Factiiv",
    category: "Business Credit Technology",
    filter: "Business Platforms",
    description:
      "Business credit and reporting platform focused on accessible commercial credit information.",
    status: "Live",
    tags: ["Business Credit", "SaaS"],
    accent: "#2563EB",
  },
  {
    name: "Red Spectrum",
    category: "Business Services & Net-30",
    filter: "Business Platforms",
    description:
      "Net-30, customer intelligence and business credit support systems.",
    status: "Live",
    tags: ["Net-30", "Intelligence"],
    accent: "#F97316",
  },
  {
    name: "Stakkz Credit",
    category: "Business Credit Education",
    filter: "Business Platforms",
    description:
      "Digital education and resources for understanding and building business credit.",
    status: "Live",
    tags: ["Education", "Resources"],
    accent: "#22D3EE",
  },
  {
    name: "Basiere Maison",
    category: "E-commerce",
    filter: "E-commerce",
    description:
      "Modern jewellery and lifestyle commerce experience with scalable checkout architecture.",
    status: "In Development",
    tags: ["Commerce", "Web"],
    accent: "#C084FC",
  },
  {
    name: "ChromeDesk",
    category: "Desktop Productivity",
    filter: "Web & Mobile",
    description:
      "Personal desktop workspace built with Electron, React and TypeScript.",
    status: "Prototype",
    tags: ["Electron", "React", "TypeScript"],
    accent: "#60A5FA",
  },
  {
    name: "PaidToday.ai",
    category: "AI & Payments",
    filter: "Experiments",
    description:
      "Experimental concept exploring AI-supported payment and business workflows.",
    status: "Concept",
    tags: ["AI", "Payments"],
    accent: "#818CF8",
  },
  {
    name: "Nexora Automations",
    category: "Automation Lab",
    filter: "AI & Automation",
    description:
      "Dashboards, internal tools and workflows for local and international operations.",
    status: "Ongoing",
    tags: ["Dashboards", "Workflows"],
    accent: "#2DD4BF",
  },
] as const;

export const explorationAreas = [
  {
    title: "AI & Automation",
    description: "Practical systems that remove repetitive work and improve response time.",
    symbol: "AI",
  },
  {
    title: "Business Platforms",
    description: "Purpose-built software for complex operational and commercial workflows.",
    symbol: "BP",
  },
  {
    title: "SaaS Products",
    description: "Focused product ideas designed for repeatable, scalable value.",
    symbol: "S",
  },
  {
    title: "Web & Mobile Development",
    description: "Responsive experiences that balance usability, speed and maintainability.",
    symbol: "WM",
  },
  {
    title: "Marketing Technology",
    description: "Connected tools that support smarter customer journeys and decision-making.",
    symbol: "MT",
  },
  {
    title: "Startup Ideas",
    description: "Early concepts tested through research, prototypes and practical experiments.",
    symbol: "SI",
  },
] as const;

export const articleIdeas = [
  {
    category: "AI & Business",
    title: "How AI Can Help Small Businesses Answer Every Customer Call",
    excerpt: "A practical look at where intelligent call handling can create real value.",
  },
  {
    category: "Systems",
    title: "Building Smarter Systems Instead of Working Harder",
    excerpt: "Notes on turning repeated operational work into dependable systems.",
  },
  {
    category: "Project Notes",
    title: "What I Learned Managing Technology Projects Across the US and Canada",
    excerpt: "Lessons about communication, operations and turning plans into delivery.",
  },
  {
    category: "Automation",
    title: "Business Ideas That Can Be Automated With AI",
    excerpt: "Exploring realistic automation opportunities without the hype.",
  },
  {
    category: "Product",
    title: "From an Idea to a Working Digital Product",
    excerpt: "A grounded path from problem discovery to a useful first release.",
  },
  {
    category: "Toolkit",
    title: "Tools and Automations I Use to Manage Multiple Projects",
    excerpt: "A future field guide to the systems behind the work.",
  },
] as const;

export const talentSkills = [
  "Frontend",
  "Backend",
  "Full Stack",
  "UI/UX",
  "AI Automation",
  "WordPress",
  "Mobile",
  "QA",
  "SEO",
] as const;

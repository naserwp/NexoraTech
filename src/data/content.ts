export const navigation = [
  { label: "Home", href: "/" },
  { label: "Projects", href: "/projects" },
  { label: "Experience", href: "/experience" },
  { label: "Daily Briefing", href: "/briefing" },
  { label: "About", href: "/about" },
  { label: "Contact", href: "/contact" },
] as const;

export const explorationAreas = [
  {
    title: "AI & Automation",
    description: "Practical systems that remove repetitive work and support better decisions.",
    symbol: "AI",
  },
  {
    title: "Business Platforms",
    description: "Purpose-built software concepts for operational and commercial workflows.",
    symbol: "BP",
  },
  {
    title: "Product Strategy",
    description: "Clear planning that connects real problems to focused product decisions.",
    symbol: "PS",
  },
  {
    title: "Web & Platform Development",
    description: "Responsive experiences that balance usability, speed and maintainability.",
    symbol: "WP",
  },
  {
    title: "Marketing Technology",
    description: "Connected tools that support useful customer journeys and organized follow-up.",
    symbol: "MT",
  },
  {
    title: "Business Research",
    description: "Ideas tested through structured research, documentation and practical experiments.",
    symbol: "BR",
  },
] as const;

export const capabilities = [
  "Product planning",
  "Technical leadership",
  "Team management",
  "Administrative operations",
  "Payment operations",
  "AI automation planning",
  "Platform development",
  "Marketing operations",
] as const;

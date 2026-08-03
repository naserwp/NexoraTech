export type AdminNavigationItem = {
  label: string;
  href: string;
  shortLabel: string;
  description: string;
};

export const adminNavigation = [
  {
    label: "Overview",
    href: "/admin",
    shortLabel: "OV",
    description: "Workspace status and recent activity",
  },
  {
    label: "Projects",
    href: "/admin/projects",
    shortLabel: "PR",
    description: "NexoraTech-owned projects and ideas",
  },
  {
    label: "Experience",
    href: "/admin/experience",
    shortLabel: "EX",
    description: "Anonymous professional experience",
  },
  {
    label: "Briefings",
    href: "/admin/briefings",
    shortLabel: "BR",
    description: "Daily Business Briefings",
  },
  {
    label: "Contact Submissions",
    href: "/admin/contact-submissions",
    shortLabel: "CO",
    description: "Private website enquiries",
  },
  {
    label: "Newsletter Subscribers",
    href: "/admin/newsletter-subscribers",
    shortLabel: "NS",
    description: "Private subscriber records",
  },
  {
    label: "Media",
    href: "/admin/media",
    shortLabel: "ME",
    description: "Managed media assets",
  },
  {
    label: "Audit Logs",
    href: "/admin/audit-logs",
    shortLabel: "AL",
    description: "Administrative activity history",
  },
] as const satisfies readonly AdminNavigationItem[];

export const adminPlaceholderSections = adminNavigation.filter(
  (item) => item.href !== "/admin",
);

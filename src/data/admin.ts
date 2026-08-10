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
    label: "Briefings",
    href: "/admin/briefings",
    shortLabel: "BR",
    description: "Daily Business Briefings",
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
    label: "Blog / Articles",
    href: "/admin/articles",
    shortLabel: "AR",
    description: "Editorial articles and ideas",
  },
  {
    label: "Media",
    href: "/admin/media",
    shortLabel: "ME",
    description: "Managed media assets",
  },
  {
    label: "Messages / Contacts",
    href: "/admin/contact-submissions",
    shortLabel: "CO",
    description: "Private website enquiries",
  },
  {
    label: "Settings",
    href: "/admin/settings",
    shortLabel: "ST",
    description: "Workspace configuration boundaries",
  },
] as const satisfies readonly AdminNavigationItem[];

export const adminPlaceholderSections = adminNavigation.filter(
  (item) => item.href !== "/admin",
);

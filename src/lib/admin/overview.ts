import "server-only";

import { createServerSupabaseClient } from "@/lib/supabase/server";

const countSources = [
  { key: "projects", label: "Projects", table: "projects", href: "/admin/projects" },
  {
    key: "experience",
    label: "Experience entries",
    table: "experience_entries",
    href: "/admin/experience",
  },
  {
    key: "briefings",
    label: "Briefings",
    table: "briefings",
    href: "/admin/briefings",
  },
  {
    key: "contacts",
    label: "Contact submissions",
    table: "contact_submissions",
    href: "/admin/contact-submissions",
  },
  {
    key: "subscribers",
    label: "Newsletter subscribers",
    table: "newsletter_subscribers",
    href: "/admin/newsletter-subscribers",
  },
  { key: "media", label: "Media assets", table: "media_assets", href: "/admin/media" },
] as const;

export type AdminOverviewCount = {
  key: (typeof countSources)[number]["key"];
  label: string;
  href: string;
  count: number | null;
  unavailable: boolean;
};

export type AdminActivity = {
  id: string;
  action: string;
  tableName: string;
  createdAt: string;
};

export type AdminOverviewData = {
  counts: AdminOverviewCount[];
  recentActivity: AdminActivity[];
  activityUnavailable: boolean;
};

export async function getAdminOverviewData(): Promise<AdminOverviewData> {
  const supabase = await createServerSupabaseClient();

  if (!supabase) {
    return {
      counts: countSources.map((source) => ({
        key: source.key,
        label: source.label,
        href: source.href,
        count: null,
        unavailable: true,
      })),
      recentActivity: [],
      activityUnavailable: true,
    };
  }

  const countResults = await Promise.all(
    countSources.map(async (source) => {
      const { count, error } = await supabase
        .from(source.table)
        .select("id", { head: true, count: "exact" });

      return {
        key: source.key,
        label: source.label,
        href: source.href,
        count: error ? null : (count ?? 0),
        unavailable: Boolean(error),
      };
    }),
  );

  const { data: activity, error: activityError } = await supabase
    .from("audit_logs")
    .select("id, action, table_name, created_at")
    .order("created_at", { ascending: false })
    .limit(8);

  return {
    counts: countResults,
    recentActivity:
      activity?.map((entry) => ({
        id: entry.id,
        action: entry.action,
        tableName: entry.table_name,
        createdAt: entry.created_at,
      })) ?? [],
    activityUnavailable: Boolean(activityError),
  };
}

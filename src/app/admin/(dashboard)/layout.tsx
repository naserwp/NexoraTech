import type { Metadata } from "next";
import { AdminShell } from "@/components/admin/admin-shell";
import { requireApprovedAdmin } from "@/lib/auth/require-admin";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: {
    default: "Admin Overview",
    template: "%s | NexoraTech Admin",
  },
  robots: { index: false, follow: false, nocache: true },
};

export default async function AdminDashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { user, profile } = await requireApprovedAdmin();

  return (
    <AdminShell
      identity={{
        displayName: profile.display_name,
        email: user.email ?? "Approved administrator",
      }}
    >
      {children}
    </AdminShell>
  );
}

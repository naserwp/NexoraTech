import type { Metadata } from "next";
import { requireApprovedAdmin } from "@/lib/auth/require-admin";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Administration",
  robots: { index: false, follow: false, nocache: true },
};

export default async function AdminPage() {
  await requireApprovedAdmin();

  return (
    <main id="main-content" className="container-shell page-content">
      <span className="eyebrow">Protected administration</span>
      <h1 className="section-title">NexoraTech Content Administration</h1>
      <p className="page-intro">
        Authentication and an approved server-verified administrator profile are
        required. Content-management controls will be added only after the
        Supabase project, first administrator and production policies are configured.
      </p>
      <section className="panel" style={{ padding: 28 }}>
        <h2 className="card-title">Security foundation active</h2>
        <ul className="detail-list">
          <li>Session identity is verified with Supabase Auth on the server.</li>
          <li>Administrator status is read from the protected profiles table.</li>
          <li>No administrator email or password is hardcoded.</li>
          <li>No private content is rendered for unauthenticated users.</li>
        </ul>
      </section>
    </main>
  );
}

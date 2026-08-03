import type { Metadata } from "next";
import Link from "next/link";
import { Brand } from "@/components/brand";
import { AdminLoginForm } from "@/components/admin/admin-login-form";

export const metadata: Metadata = {
  title: "Administrator Sign In",
  robots: { index: false, follow: false, nocache: true },
};

export default function AdminLoginPage() {
  return (
    <main className="admin-login-page">
      <section className="admin-login-card" aria-labelledby="admin-login-title">
        <Link href="/" className="admin-login-brand" aria-label="Return to NexoraTech">
          <Brand />
        </Link>
        <span className="admin-security-label">Protected administration</span>
        <h1 id="admin-login-title">Welcome back</h1>
        <p>
          Sign in with an approved administrator account to access the private
          NexoraTech workspace.
        </p>
        <AdminLoginForm />
        <Link className="admin-return-link" href="/">
          Return to public website
        </Link>
      </section>
    </main>
  );
}

"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { Brand } from "@/components/brand";
import { adminNavigation } from "@/data/admin";
import { createPublicBrowserClient } from "@/lib/supabase/browser";

type AdminIdentity = {
  displayName: string;
  email: string;
};

function isActivePath(pathname: string, href: string) {
  return href === "/admin"
    ? pathname === href
    : pathname === href || pathname.startsWith(`${href}/`);
}

function AdminNavigation({
  pathname,
  onNavigate,
}: {
  pathname: string;
  onNavigate?: () => void;
}) {
  return (
    <nav className="admin-navigation" aria-label="Administration">
      {adminNavigation.map((item) => {
        const active = isActivePath(pathname, item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            data-active={active}
            onClick={onNavigate}
          >
            <span className="admin-nav-icon" aria-hidden="true">
              {item.shortLabel}
            </span>
            <span>{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}

function LogoutButton({ compact = false }: { compact?: boolean }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState(false);

  async function logout() {
    setPending(true);
    setFailed(false);
    const supabase = createPublicBrowserClient();

    if (!supabase) {
      setPending(false);
      setFailed(true);
      return;
    }

    const { error } = await supabase.auth.signOut();
    if (error) {
      setPending(false);
      setFailed(true);
      return;
    }

    router.replace("/admin/login");
    router.refresh();
  }

  return (
    <div className="admin-logout-wrap">
      <button
        className={compact ? "admin-logout admin-logout-compact" : "admin-logout"}
        type="button"
        disabled={pending}
        onClick={logout}
      >
        {pending ? "Signing out…" : "Sign out"}
      </button>
      {failed && (
        <span className="admin-control-error" role="status">
          Sign out failed. Please try again.
        </span>
      )}
    </div>
  );
}

export function AdminShell({
  identity,
  children,
}: {
  identity: AdminIdentity;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === "Escape") setMobileOpen(false);
    }
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, []);

  return (
    <div className="admin-shell">
      <a className="skip-link" href="#admin-main">
        Skip to dashboard content
      </a>

      <aside className="admin-sidebar">
        <Link href="/admin" className="admin-brand" aria-label="NexoraTech admin overview">
          <Brand />
          <span>Administration</span>
        </Link>
        <AdminNavigation pathname={pathname} />
        <div className="admin-sidebar-footer">
          <div className="admin-identity">
            <span className="admin-avatar" aria-hidden="true">
              {identity.displayName.slice(0, 1).toUpperCase()}
            </span>
            <span>
              <strong>{identity.displayName}</strong>
              <small>{identity.email}</small>
            </span>
          </div>
          <LogoutButton />
        </div>
      </aside>

      <div className="admin-workspace">
        <header className="admin-header">
          <button
            className="admin-menu-button"
            type="button"
            aria-expanded={mobileOpen}
            aria-controls="admin-mobile-navigation"
            onClick={() => setMobileOpen((current) => !current)}
          >
            <span aria-hidden="true">{mobileOpen ? "×" : "☰"}</span>
            <span className="sr-only">
              {mobileOpen ? "Close admin navigation" : "Open admin navigation"}
            </span>
          </button>
          <div>
            <span className="admin-header-kicker">Secure workspace</span>
            <strong>NexoraTech Admin</strong>
          </div>
          <div className="admin-header-actions">
            <span className="admin-header-name">{identity.displayName}</span>
            <LogoutButton compact />
          </div>
        </header>

        <div
          id="admin-mobile-navigation"
          className="admin-mobile-panel"
          data-open={mobileOpen}
        >
          <AdminNavigation
            pathname={pathname}
            onNavigate={() => setMobileOpen(false)}
          />
          <div className="admin-mobile-footer">
            <div className="admin-identity">
              <span className="admin-avatar" aria-hidden="true">
                {identity.displayName.slice(0, 1).toUpperCase()}
              </span>
              <span>
                <strong>{identity.displayName}</strong>
                <small>{identity.email}</small>
              </span>
            </div>
            <LogoutButton />
          </div>
        </div>

        <main id="admin-main" className="admin-main">
          {children}
        </main>
      </div>
    </div>
  );
}

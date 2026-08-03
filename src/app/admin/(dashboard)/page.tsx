import Link from "next/link";
import { getAdminOverviewData } from "@/lib/admin/overview";

function formatActivityDate(value: string) {
  return new Intl.DateTimeFormat("en", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "UTC",
  }).format(new Date(value));
}

export default async function AdminOverviewPage() {
  const overview = await getAdminOverviewData();

  return (
    <>
      <header className="admin-page-heading">
        <div>
          <span className="admin-page-eyebrow">Overview</span>
          <h1>Workspace overview</h1>
          <p>
            A read-only view of real content and private workspace activity.
          </p>
        </div>
        <span className="admin-live-badge">
          <i aria-hidden="true" />
          Development workspace
        </span>
      </header>

      <section aria-labelledby="admin-counts-heading">
        <div className="admin-section-heading">
          <div>
            <h2 id="admin-counts-heading">Content at a glance</h2>
            <p>Current database totals. No sample records are included.</p>
          </div>
        </div>
        <div className="admin-stat-grid">
          {overview.counts.map((item) => (
            <article className="admin-stat-card" key={item.key}>
              <span>{item.label}</span>
              <strong>{item.unavailable ? "—" : item.count}</strong>
              <small>
                {item.unavailable
                  ? "Temporarily unavailable"
                  : item.count === 1
                    ? "1 database record"
                    : `${item.count} database records`}
              </small>
              <Link href={item.href}>
                View section
              </Link>
            </article>
          ))}
        </div>
      </section>

      <section className="admin-activity-section" aria-labelledby="recent-activity-heading">
        <div className="admin-section-heading">
          <div>
            <h2 id="recent-activity-heading">Recent activity</h2>
            <p>Latest entries recorded in the protected audit log.</p>
          </div>
        </div>

        <div className="admin-activity-panel">
          {overview.activityUnavailable ? (
            <div className="admin-state-message" role="status">
              <strong>Activity is temporarily unavailable</strong>
              <span>The dashboard could not safely load audit records.</span>
            </div>
          ) : overview.recentActivity.length === 0 ? (
            <div className="admin-state-message">
              <strong>No recorded activity yet</strong>
              <span>
                Verified administrative actions will appear here when audit
                events are created.
              </span>
            </div>
          ) : (
            <ol className="admin-activity-list">
              {overview.recentActivity.map((entry) => (
                <li key={entry.id}>
                  <span className="admin-activity-marker" aria-hidden="true" />
                  <div>
                    <strong>{entry.action}</strong>
                    <span>{entry.tableName.replaceAll("_", " ")}</span>
                  </div>
                  <time dateTime={entry.createdAt}>
                    {formatActivityDate(entry.createdAt)}
                  </time>
                </li>
              ))}
            </ol>
          )}
        </div>
      </section>
    </>
  );
}

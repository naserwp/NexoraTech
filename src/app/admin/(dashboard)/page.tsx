import Link from "next/link";
import { getAdminOverviewData } from "@/lib/admin/overview";
import { getBriefingOverview } from "@/lib/admin/briefings";

function formatActivityDate(value: string) {
  return new Intl.DateTimeFormat("en", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "UTC",
  }).format(new Date(value));
}

export default async function AdminOverviewPage() {
  const [overview, briefingOverview] = await Promise.all([
    getAdminOverviewData(),
    getBriefingOverview(),
  ]);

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

      <section className="admin-briefing-overview" aria-labelledby="briefing-overview-heading">
        <div className="admin-section-heading">
          <div>
            <h2 id="briefing-overview-heading">Daily Briefing workflow</h2>
            <p>Real editorial status from the protected development database.</p>
          </div>
          <Link className="button button-secondary" href="/admin/briefings">Manage briefings</Link>
        </div>
        <div className="admin-stat-grid admin-stat-grid-three">
          {[
            ["Drafts", briefingOverview.drafts],
            ["Published", briefingOverview.published],
            ["Pending verification", briefingOverview.pending],
          ].map(([label, count]) => (
            <article className="admin-stat-card" key={String(label)}>
              <span>{label}</span>
              <strong>{count === null ? "—" : count}</strong>
              <small>{count === null ? "Temporarily unavailable" : "Current database total"}</small>
            </article>
          ))}
        </div>
        <div className="admin-activity-panel admin-briefing-recent">
          <h3>Recent briefing activity</h3>
          {briefingOverview.unavailable ? <div className="admin-state-message" role="status"><strong>Briefing activity is unavailable</strong><span>Protected records could not be loaded safely.</span></div> : briefingOverview.recent.length === 0 ? <div className="admin-state-message"><strong>No briefing activity yet</strong><span>Created and generated drafts will appear here.</span></div> : <ol className="admin-activity-list">{briefingOverview.recent.map((entry) => <li key={entry.id}><span className="admin-activity-marker" aria-hidden="true" /><div><strong>{entry.title}</strong><span>{entry.publication_status} · {entry.verification_status}</span></div><time dateTime={entry.updated_at}>{formatActivityDate(entry.updated_at)}</time></li>)}</ol>}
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

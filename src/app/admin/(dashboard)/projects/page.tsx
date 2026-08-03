import type { Metadata } from "next";
import Link from "next/link";
import {
  projectStageLabels,
  projectStageValues,
} from "@/data/project-admin";
import { ProjectPublicationControl } from "@/components/admin/project-publication-control";
import {
  getAdminProjects,
  normalizeProjectFilters,
} from "@/lib/admin/projects";
import { requireApprovedAdmin } from "@/lib/auth/require-admin";

export const metadata: Metadata = { title: "Projects" };

type AdminProjectsPageProps = {
  searchParams: Promise<{
    search?: string;
    stage?: string;
    publication?: string;
    created?: string;
    changed?: string;
    audit?: string;
  }>;
};

function formatDate(value: string) {
  return new Intl.DateTimeFormat("en", {
    dateStyle: "medium",
    timeZone: "UTC",
  }).format(new Date(`${value}T00:00:00.000Z`));
}

export default async function AdminProjectsPage({
  searchParams,
}: AdminProjectsPageProps) {
  await requireApprovedAdmin();
  const params = await searchParams;
  const filters = normalizeProjectFilters(params);
  const result = await getAdminProjects(filters);
  const hasFilters = Boolean(
    filters.search || filters.stage || filters.publication,
  );

  return (
    <>
      <header className="admin-page-heading admin-projects-heading">
        <div>
          <span className="admin-page-eyebrow">Projects CMS</span>
          <h1>Projects</h1>
          <p>
            Create, review, and publish factual NexoraTech project records.
          </p>
        </div>
        <Link className="button button-primary" href="/admin/projects/new">
          Create project
        </Link>
      </header>

      {params.created === "1" && (
        <div className="admin-feedback admin-feedback-success" role="status">
          <strong>Draft created</strong>
          <span>The project was saved as a private draft.</span>
        </div>
      )}
      {params.changed === "published" && (
        <div className="admin-feedback admin-feedback-success" role="status">
          <strong>Project published</strong>
          <span>The project is now available to public project routes.</span>
        </div>
      )}
      {params.changed === "draft" && (
        <div className="admin-feedback admin-feedback-success" role="status">
          <strong>Project unpublished</strong>
          <span>The project returned to draft status.</span>
        </div>
      )}
      {params.audit === "warning" && (
        <div className="admin-feedback admin-feedback-warning" role="status">
          <strong>Project saved with an audit warning</strong>
          <span>The content changed, but its audit entry could not be recorded.</span>
        </div>
      )}
      {["error", "invalid", "missing"].includes(params.changed ?? "") && (
        <div className="admin-feedback admin-feedback-error" role="alert">
          <strong>Publication status unchanged</strong>
          <span>The requested status change could not be completed safely.</span>
        </div>
      )}

      <form className="admin-project-filters" method="get">
        <div className="admin-project-filter-search">
          <label htmlFor="project-search">Search projects</label>
          <input
            id="project-search"
            name="search"
            type="search"
            defaultValue={filters.search}
            placeholder="Title, slug, or category"
            maxLength={160}
          />
        </div>
        <div>
          <label htmlFor="project-stage">Stage</label>
          <select id="project-stage" name="stage" defaultValue={filters.stage}>
            <option value="">All stages</option>
            {projectStageValues.map((stage) => (
              <option value={stage} key={stage}>
                {projectStageLabels[stage]}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="project-publication">Publication</label>
          <select
            id="project-publication"
            name="publication"
            defaultValue={filters.publication}
          >
            <option value="">All statuses</option>
            <option value="draft">Draft</option>
            <option value="published">Published</option>
          </select>
        </div>
        <button className="button button-secondary" type="submit">
          Apply filters
        </button>
        {hasFilters && (
          <Link className="admin-filter-reset" href="/admin/projects">
            Clear
          </Link>
        )}
      </form>

      {result.unavailable ? (
        <section className="admin-project-state" role="status">
          <span className="admin-placeholder-icon" aria-hidden="true">
            PR
          </span>
          <div>
            <h2>Projects are temporarily unavailable</h2>
            <p>The protected project records could not be loaded safely.</p>
          </div>
        </section>
      ) : result.projects.length === 0 ? (
        <section className="admin-project-state">
          <span className="admin-placeholder-icon" aria-hidden="true">
            PR
          </span>
          <div>
            <h2>{hasFilters ? "No matching projects" : "No projects yet"}</h2>
            <p>
              {hasFilters
                ? "Adjust or clear the current search filters."
                : "Create the first factual project record when content is ready."}
            </p>
          </div>
        </section>
      ) : (
        <div className="admin-project-list" role="list">
          {result.projects.map((project) => (
            <article className="admin-project-row" role="listitem" key={project.id}>
              <div className="admin-project-row-main">
                <div className="admin-project-row-badges">
                  <span data-project-stage={project.status}>
                    {projectStageLabels[project.status]}
                  </span>
                  <span data-publication={project.publicationStatus}>
                    {project.publicationStatus}
                  </span>
                </div>
                <h2>{project.title}</h2>
                <p>
                  {project.category} · /{project.slug}
                </p>
                <small>
                  Content updated {formatDate(project.lastUpdated)}
                </small>
              </div>
              <div className="admin-project-row-actions">
                <Link
                  className="admin-project-edit"
                  href={`/admin/projects/${project.id}/edit`}
                >
                  Edit
                </Link>
                <ProjectPublicationControl
                  projectId={project.id}
                  currentStatus={project.publicationStatus}
                  projectTitle={project.title}
                />
              </div>
            </article>
          ))}
        </div>
      )}
    </>
  );
}

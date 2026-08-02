import Link from "next/link";
import type { IndustryExperience } from "@/data/experience";
import type { NexoraProject } from "@/data/projects";

export function StatusBadge({ status }: { status: NexoraProject["status"] }) {
  return <span className="status-badge" data-status={status}>{status}</span>;
}

export function ProjectCard({ project }: { project: NexoraProject }) {
  return (
    <article
      className="entry-card panel"
      style={{ "--accent": project.accent } as React.CSSProperties}
    >
      <div className="entry-card-top">
        <span className="entry-category">{project.category}</span>
        <StatusBadge status={project.status} />
      </div>
      <h3 className="card-title">{project.title}</h3>
      <p>{project.summary}</p>
      <div className="fact-labels">
        {project.currentProgress.slice(0, 2).map((item) => <span key={item}>{item}</span>)}
      </div>
      <Link className="text-link" href={`/projects/${project.slug}`}>
        View project details →
      </Link>
    </article>
  );
}

export function ExperienceCard({ experience }: { experience: IndustryExperience }) {
  return (
    <article className="entry-card experience-card panel">
      <div className="entry-card-top">
        <span className="entry-category">{experience.industry}</span>
        <span className="confidential-chip">Anonymized</span>
      </div>
      <h3 className="card-title">{experience.title}</h3>
      <p>{experience.summary}</p>
      <div className="fact-labels">
        {experience.contributionLabels.map((item) => <span key={item}>{item}</span>)}
      </div>
      <Link className="text-link" href={`/experience/${experience.slug}`}>
        View experience details →
      </Link>
    </article>
  );
}

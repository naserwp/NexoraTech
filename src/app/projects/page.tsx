import type { Metadata } from "next";
import { ProjectCard } from "@/components/content-cards";
import { PageHero } from "@/components/page-layout";
import { SitePage } from "@/components/site-chrome";
import { getPublicProjects } from "@/lib/projects/public";

export const metadata: Metadata = {
  title: "NexoraTech Projects & Ideas",
  description: "NexoraTech-owned product ideas, research and practical technology concepts with honest development statuses.",
  alternates: { canonical: "/projects" },
};

export default async function ProjectsPage() {
  const projects = await getPublicProjects();

  return (
    <SitePage>
      <PageHero
        eyebrow="NexoraTech-owned work"
        title="Projects & Ideas"
        description="Personal product concepts, automation research and experimental software ideas. Every entry documents its current status, progress and next planned step."
      />
      <section className="container-shell page-content">
        <p className="page-intro">
          These are NexoraTech concepts owned and directed by Naser Hossain. An
          entry marked Idea, Research or Planning is intentionally presented as
          unfinished work—not as a launched product.
        </p>
        <div className="entry-grid">
          {projects.map((project) => <ProjectCard project={project} key={project.slug} />)}
        </div>
      </section>
    </SitePage>
  );
}

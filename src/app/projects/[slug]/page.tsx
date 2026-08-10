import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { StatusBadge } from "@/components/content-cards";
import { BulletList, ContentSection, PageHero } from "@/components/page-layout";
import { SitePage } from "@/components/site-chrome";
import { PublicMediaGallery } from "@/components/public-media-gallery";
import { projects } from "@/data/projects";
import { getPublicGallery, getPublicMedia } from "@/lib/media/public";
import { getPublicProject } from "@/lib/projects/public";

type ProjectPageProps = { params: Promise<{ slug: string }> };

export function generateStaticParams() {
  return projects.map((project) => ({ slug: project.slug }));
}

export async function generateMetadata({ params }: ProjectPageProps): Promise<Metadata> {
  const project = await getPublicProject((await params).slug);
  const image = await getPublicMedia(project?.coverMediaId);
  return project
    ? { title: project.seoTitle || project.title, description: project.seoDescription || project.summary, alternates: { canonical: project.canonicalUrl || `/projects/${project.slug}` }, openGraph: { type: "article", title: project.openGraphTitle || project.seoTitle || project.title, description: project.openGraphDescription || project.seoDescription || project.summary, images: image ? [{ url: image.url, alt: image.altText }] : undefined }, twitter: { card: image ? "summary_large_image" : "summary", title: project.twitterTitle || project.seoTitle || project.title, description: project.twitterDescription || project.seoDescription || project.summary, images: image ? [image.url] : undefined } }
    : { title: "Project not found" };
}

export default async function ProjectDetailPage({ params }: ProjectPageProps) {
  const project = await getPublicProject((await params).slug);
  if (!project) notFound();
  const gallery = await getPublicGallery("project", project.id);
  const jsonLd = { "@context": "https://schema.org", "@type": "CreativeWork", name: project.title, description: project.seoDescription || project.summary, url: project.canonicalUrl || undefined, creator: { "@type": "Organization", name: "NexoraTech" } };

  return (
    <SitePage>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <PageHero
        eyebrow={project.category}
        title={project.title}
        description={project.summary}
        badge={<StatusBadge status={project.status} />}
      />
      <div className="container-shell detail-layout">
        <div className="detail-main">
          <ContentSection title="Overview"><p>{project.overview}</p></ContentSection>
          <ContentSection title="Problem or opportunity"><p>{project.opportunity}</p></ContentSection>
          <ContentSection title="Proposed solution"><p>{project.proposedSolution}</p></ContentSection>
          <ContentSection title="Planned features"><BulletList items={project.plannedFeatures} /></ContentSection>
          <ContentSection title="Technology plan"><BulletList items={project.technologyPlan} /></ContentSection>
          <ContentSection title="Current progress"><BulletList items={project.currentProgress} /></ContentSection>
          <ContentSection title="Roadmap">
            <div className="roadmap">
              {project.roadmap.map((item) => (
                <article className="roadmap-item" key={item.phase}>
                  <div><strong>{item.phase}</strong><span>{item.state}</span></div>
                  <p>{item.description}</p>
                </article>
              ))}
            </div>
          </ContentSection>
          <ContentSection title="Naser's role"><p>{project.role}</p></ContentSection>
          <PublicMediaGallery items={gallery} />
        </div>
        <aside className="detail-aside panel">
          <h2>Project record</h2>
          <dl className="meta-list">
            <div><dt>Status</dt><dd><StatusBadge status={project.status} /></dd></div>
            <div><dt>Category</dt><dd>{project.category}</dd></div>
            <div><dt>Ownership</dt><dd>NexoraTech-owned concept</dd></div>
            <div><dt>Last updated</dt><dd><time dateTime={project.lastUpdated}>{project.lastUpdated}</time></dd></div>
          </dl>
        </aside>
      </div>
    </SitePage>
  );
}

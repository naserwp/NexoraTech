import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BulletList, ContentSection, PageHero } from "@/components/page-layout";
import { SitePage } from "@/components/site-chrome";
import { briefings, getBriefing } from "@/data/briefings";

type BriefingPageProps = { params: Promise<{ slug: string }> };

export function generateStaticParams() {
  return briefings.map((briefing) => ({ slug: briefing.slug }));
}

export async function generateMetadata({ params }: BriefingPageProps): Promise<Metadata> {
  const briefing = getBriefing((await params).slug);
  return briefing
    ? { title: briefing.title, description: briefing.introduction }
    : { title: "Briefing not found" };
}

export default async function BriefingDetailPage({ params }: BriefingPageProps) {
  const briefing = getBriefing((await params).slug);
  if (!briefing) notFound();

  return (
    <SitePage>
      <PageHero
        eyebrow={`Briefing date · ${briefing.date}`}
        title={briefing.title}
        description={briefing.introduction}
        badge={briefing.isDemo ? <span className="demo-badge">Demo — not current news</span> : undefined}
      />
      <section className="container-shell page-content">
        <aside className="verification-notice">
          <strong>Source verification required</strong>
          <p>This demonstration is not published reporting. Future items must be reviewed against their linked source before release.</p>
        </aside>
        <div className="briefing-list" style={{ marginTop: 32 }}>
          {briefing.items.map((item) => (
            <article className="briefing-card panel" key={item.title}>
              <div className="entry-card-top">
                <span className="entry-category">{item.category}</span>
                <span className="demo-badge">{item.verification}</span>
              </div>
              <h2>{item.title}</h2>
              <div className="source-meta">
                <span>Source: {item.source}</span>
                <span>Published: <time dateTime={item.publicationDate}>{item.publicationDate}</time></span>
                <span>Event date: <time dateTime={item.eventDate}>{item.eventDate}</time></span>
                <a className="source-link" href={item.sourceUrl} rel="noopener noreferrer" target="_blank">Source URL ↗</a>
              </div>
              <ContentSection title="Summary"><p>{item.summary}</p></ContentSection>
              <ContentSection title="Why it matters"><p>{item.whyItMatters}</p></ContentSection>
            </article>
          ))}
        </div>
        <ContentSection title="Actionable ideas" className="panel-section">
          <BulletList items={briefing.actionableIdeas} />
        </ContentSection>
      </section>
    </SitePage>
  );
}

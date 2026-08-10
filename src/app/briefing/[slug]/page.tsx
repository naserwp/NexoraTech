import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BulletList, ContentSection, PageHero } from "@/components/page-layout";
import { SitePage } from "@/components/site-chrome";
import { getPublishedBriefing } from "@/lib/briefings/public";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const briefing = await getPublishedBriefing((await params).slug);
  if (!briefing) return { title: "Briefing not found" };
  if ("seo_title" in briefing) return {
    title: briefing.seo_title || briefing.title,
    description: briefing.seo_description || briefing.executive_summary,
    alternates: briefing.canonical_url ? { canonical: briefing.canonical_url } : undefined,
    openGraph: { title: briefing.open_graph_title || briefing.seo_title || briefing.title, description: briefing.open_graph_description || briefing.seo_description || briefing.executive_summary, type: "article" },
    twitter: { card: "summary_large_image", title: briefing.twitter_title || briefing.seo_title || briefing.title, description: briefing.twitter_description || briefing.seo_description || briefing.executive_summary },
  };
  return { title: briefing.title, description: briefing.introduction };
}

export default async function BriefingDetailPage({ params }: Props) {
  const briefing = await getPublishedBriefing((await params).slug);
  if (!briefing) notFound();
  if (!("briefing_date" in briefing)) return <SitePage><PageHero eyebrow={`Briefing date · ${briefing.date}`} title={briefing.title} description={briefing.introduction} badge={briefing.isDemo ? <span className="demo-badge">Demo — not current news</span> : undefined} /><section className="container-shell page-content"><aside className="verification-notice"><strong>Source verification required</strong><p>This demonstration is not published reporting.</p></aside><ContentSection title="Actionable ideas" className="panel-section"><BulletList items={briefing.actionableIdeas} /></ContentSection></section></SitePage>;
  const jsonLd = { "@context": "https://schema.org", "@type": briefing.structured_data_type, headline: briefing.title, description: briefing.seo_description || briefing.executive_summary, datePublished: briefing.published_at, mainEntityOfPage: briefing.canonical_url || undefined };
  return <SitePage><script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} /><PageHero eyebrow={`Briefing date · ${briefing.briefing_date}`} title={briefing.title} description={briefing.executive_summary} badge={briefing.reading_time_minutes ? <span className="demo-badge">{briefing.reading_time_minutes} min read</span> : undefined} /><section className="container-shell page-content"><div className="briefing-list">{briefing.items.map((item) => <article className="briefing-card panel" key={item.id}><div className="entry-card-top"><span className="entry-category">{item.category}</span><span className="demo-badge">Verified</span></div><h2>{item.headline}</h2><ContentSection title="Summary"><p>{item.summary}</p></ContentSection><ContentSection title="Why it matters"><p>{item.why_it_matters}</p></ContentSection>{item.actionable_takeaway && <ContentSection title="Actionable takeaway"><p>{item.actionable_takeaway}</p></ContentSection>}<div className="source-meta">{item.sources.map((source) => <a key={source.canonical_source_url} className="source-link" href={source.canonical_source_url} rel="noopener noreferrer" target="_blank">{source.source_name} · {source.publication_date} ↗</a>)}</div></article>)}</div><ContentSection title="Actionable ideas" className="panel-section"><BulletList items={briefing.actionable_ideas} /></ContentSection></section></SitePage>;
}

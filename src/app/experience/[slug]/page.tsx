import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BulletList, ConfidentialityNotice, ContentSection, PageHero } from "@/components/page-layout";
import { SitePage } from "@/components/site-chrome";
import { experiences } from "@/data/experience";
import { getPublicExperience } from "@/lib/experience/public";

type ExperiencePageProps = { params: Promise<{ slug: string }> };

export function generateStaticParams() {
  return experiences.map((experience) => ({ slug: experience.slug }));
}

export async function generateMetadata({ params }: ExperiencePageProps): Promise<Metadata> {
  const experience = await getPublicExperience((await params).slug);
  return experience
    ? { title: experience.seoTitle || experience.title, description: experience.seoDescription || experience.summary, alternates: experience.canonicalUrl ? { canonical: experience.canonicalUrl } : undefined, openGraph: { type: "article", title: experience.openGraphTitle || experience.seoTitle || experience.title, description: experience.openGraphDescription || experience.seoDescription || experience.summary }, twitter: { card: "summary_large_image", title: experience.twitterTitle || experience.seoTitle || experience.title, description: experience.twitterDescription || experience.seoDescription || experience.summary } }
    : { title: "Experience not found" };
}

export default async function ExperienceDetailPage({ params }: ExperiencePageProps) {
  const experience = await getPublicExperience((await params).slug);
  if (!experience) notFound();
  const jsonLd = { "@context": "https://schema.org", "@type": "CreativeWork", name: experience.title, description: experience.seoDescription || experience.summary, datePublished: experience.publishedAt || undefined, creator: { "@type": "Organization", name: "NexoraTech" } };

  return (
    <SitePage>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <PageHero
        eyebrow={experience.industry}
        title={experience.title}
        description={experience.summary}
        badge={<span className="confidential-chip">Anonymized</span>}
      />
      <div className="container-shell detail-layout">
        <div className="detail-main">
          <ContentSection title="Business challenge"><p>{experience.businessChallenge}</p></ContentSection>
          <ContentSection title="Responsibilities"><BulletList items={experience.responsibilities} /></ContentSection>
          <ContentSection title="Planning & administration"><BulletList items={experience.planningAdministration} /></ContentSection>
          <ContentSection title="Team management"><BulletList items={experience.teamManagement} /></ContentSection>
          <ContentSection title="Payroll & accounting coordination"><BulletList items={experience.payrollAccounting} /></ContentSection>
          <ContentSection title="Payment & merchant operations"><BulletList items={experience.paymentOperations} /></ContentSection>
          <ContentSection title="Product & technical leadership"><BulletList items={experience.technicalLeadership} /></ContentSection>
          <ContentSection title="Automation contribution"><BulletList items={experience.automationContribution} /></ContentSection>
          <ContentSection title="Skills & tools"><BulletList items={experience.skillsTools} /></ContentSection>
        </div>
        <aside className="detail-aside panel">
          <h2>Experience record</h2>
          <dl className="meta-list">
            <div><dt>Industry</dt><dd>{experience.industry}</dd></div>
            <div><dt>Contribution</dt><dd>{experience.contributionLabels.join(" · ")}</dd></div>
          </dl>
          <div style={{ marginTop: 24 }}><ConfidentialityNotice /></div>
        </aside>
      </div>
    </SitePage>
  );
}

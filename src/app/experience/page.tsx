import type { Metadata } from "next";
import { ExperienceCard } from "@/components/content-cards";
import { ConfidentialityNotice, PageHero } from "@/components/page-layout";
import { SitePage } from "@/components/site-chrome";
import { getPublicExperiences } from "@/lib/experience/public";

export const metadata: Metadata = {
  title: "Professional Industry Experience",
  description: "Anonymized technology and operations experience presented without employer, client or product-identifying information.",
  alternates: { canonical: "/experience" },
};

export default async function ExperiencePage() {
  const experiences = await getPublicExperiences();
  return (
    <SitePage>
      <PageHero
        eyebrow="Confidentiality-first portfolio"
        title="Professional Industry Experience"
        description="An anonymized view of Naser's responsibilities, capabilities and contributions across technology and business operations."
      />
      <section className="container-shell page-content">
        <ConfidentialityNotice />
        <div className="entry-grid entry-grid-two" style={{ marginTop: 32 }}>
          {experiences.map((experience) => (
            <ExperienceCard experience={experience} key={experience.slug} />
          ))}
        </div>
      </section>
    </SitePage>
  );
}

import type { Metadata } from "next";
import { BulletList, ContentSection, PageHero } from "@/components/page-layout";
import { SitePage } from "@/components/site-chrome";

export const metadata: Metadata = {
  title: "About Naser Hossain",
  description: "Naser Hossain's technology, product planning and business-operations capabilities.",
};

const capabilityGroups = {
  "Product & technical leadership": [
    "Product planning and requirement definition",
    "CTO-level technical leadership",
    "Website and platform development",
    "Developer and specialist coordination",
  ],
  "Business operations": [
    "Administrative operations",
    "Team and developer management",
    "Payroll and accounting coordination",
    "Company payment operations",
    "Merchant and payment-platform management",
  ],
  "Automation & growth": [
    "AI automation planning",
    "Workflow design",
    "Marketing and CRM operations",
    "Business and product research",
  ],
};

export default function AboutPage() {
  return (
    <SitePage>
      <PageHero
        eyebrow="Technology and operations"
        title="About Naser Hossain"
        description="An experienced technology and operations professional working across product planning, technical leadership, administration, payments, automation and digital platforms."
      />
      <div className="container-shell detail-layout">
        <div className="detail-main">
          <ContentSection title="Professional profile">
            <p>
              Naser works with businesses and technology teams to translate operational
              needs into organized plans, coordinated implementation and maintainable
              systems. NexoraTech is his personal platform for original ideas, research
              and product concepts; it does not claim ownership of organizations he
              supports professionally.
            </p>
          </ContentSection>
          {Object.entries(capabilityGroups).map(([title, items]) => (
            <ContentSection title={title} key={title}><BulletList items={items} /></ContentSection>
          ))}
        </div>
        <aside className="detail-aside panel">
          <h2>Working approach</h2>
          <dl className="meta-list">
            <div><dt>Planning</dt><dd>Clarify the problem, people and constraints.</dd></div>
            <div><dt>Coordination</dt><dd>Connect operational and technical responsibilities.</dd></div>
            <div><dt>Implementation</dt><dd>Manage delivery with visible decisions and follow-up.</dd></div>
            <div><dt>Confidentiality</dt><dd>Protect employer, client and customer information.</dd></div>
          </dl>
        </aside>
      </div>
    </SitePage>
  );
}

import Image from "next/image";
import Link from "next/link";
import { capabilities, explorationAreas } from "@/data/content";
import { experiences } from "@/data/experience";
import { projects } from "@/data/projects";
import { ExperienceCard, ProjectCard } from "./content-cards";

export function Hero() {
  return (
    <section className="hero" id="home">
      <div className="hero-grid" aria-hidden="true" />
      <div className="container-shell hero-inner">
        <div className="hero-copy">
          <span className="eyebrow">Naser Hossain&apos;s Technology &amp; Innovation Hub</span>
          <h1 className="display-title">
            Building <span>Practical Technology</span> for Real Businesses.
          </h1>
          <p>
            NexoraTech brings together Naser&apos;s own product ideas, AI automation
            research and practical technology planning—alongside anonymized insight
            from professional industry experience.
          </p>
          <div className="hero-actions">
            <Link className="button button-primary" href="/projects">Explore NexoraTech Projects <b>→</b></Link>
            <Link className="button button-secondary" href="/experience">View Industry Experience</Link>
          </div>
          <Link className="talent-link" href="/briefing">
            Read the Daily Business Briefing <span>→</span>
          </Link>
        </div>
        <div className="hero-visual" aria-label="NexoraTech technology network">
          <div className="visual-glow" />
          <div className="monogram-card panel">
            <Image src="/nexora-mark.svg" alt="NexoraTech N monogram" width={260} height={260} priority />
            {["AI", "Products", "Automation", "Operations", "Strategy", "Web"].map((node, index) => (
              <span className={`node node-${index + 1}`} key={node}>{node}</span>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

export function OwnedProjects() {
  return (
    <section className="section projects-section" id="projects">
      <div className="container-shell">
        <div className="section-heading section-heading-row">
          <div>
            <span className="eyebrow">NexoraTech-owned concepts</span>
            <h2 className="section-title">Projects &amp; Ideas</h2>
            <p className="section-copy">
              Personal product concepts and research, each with an honest status and a documented next step.
            </p>
          </div>
          <Link className="button button-secondary" href="/projects">View all projects</Link>
        </div>
        <div className="entry-grid">
          {projects.slice(0, 3).map((project) => <ProjectCard project={project} key={project.slug} />)}
        </div>
      </div>
    </section>
  );
}

export function ProfessionalExperience() {
  return (
    <section className="section experience-section" id="experience">
      <div className="container-shell">
        <div className="section-heading section-heading-row">
          <div>
            <span className="eyebrow">Confidentiality-first portfolio</span>
            <h2 className="section-title">Professional Industry Experience</h2>
            <p className="section-copy">
              Anonymized responsibilities, capabilities and contributions without disclosing employer or client identities.
            </p>
          </div>
          <Link className="button button-secondary" href="/experience">View all experience</Link>
        </div>
        <div className="entry-grid entry-grid-two">
          {experiences.slice(0, 2).map((experience) => (
            <ExperienceCard experience={experience} key={experience.slug} />
          ))}
        </div>
      </div>
    </section>
  );
}

export function Exploration() {
  return (
    <section className="section exploration">
      <div className="container-shell">
        <div className="section-heading">
          <span className="eyebrow">What NexoraTech explores</span>
          <h2 className="section-title">Technology with a practical destination.</h2>
          <p className="section-copy">
            Connected areas where research and ideas can become useful products, services and systems.
          </p>
        </div>
        <div className="exploration-grid">
          {explorationAreas.map((area) => (
            <article className="exploration-card panel" key={area.title}>
              <span className="area-symbol" aria-hidden="true">{area.symbol}</span>
              <h3 className="card-title">{area.title}</h3>
              <p>{area.description}</p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

export function BriefingPreview() {
  return (
    <section className="section briefing-preview">
      <div className="container-shell briefing-panel panel">
        <div>
          <span className="eyebrow">Source-first business context</span>
          <h2 className="section-title">Daily Business Briefing</h2>
          <p className="section-copy">
            A future daily view of verified business, finance, marketing and technology developments—with source and event dates kept visible.
          </p>
        </div>
        <div className="briefing-principles">
          <span>Sources required</span>
          <span>Human verification before publication</span>
          <span>No automated current-news publishing yet</span>
        </div>
        <Link className="button button-primary" href="/briefing">Open briefing foundation →</Link>
      </div>
    </section>
  );
}

export function AboutPreview() {
  return (
    <section className="section about-section" id="about">
      <div className="container-shell about-layout">
        <div className="portrait-placeholder panel" role="img" aria-label="Naser Hossain profile monogram">
          <div className="portrait-monogram">NH</div>
          <span>Naser Hossain</span>
          <small>Technology and operations professional</small>
        </div>
        <div className="about-copy">
          <span className="eyebrow">Professional profile</span>
          <h2 className="section-title">The Person Behind NexoraTech</h2>
          <p className="section-copy">
            Naser works across product planning, technical leadership, team coordination,
            administrative operations, payment operations, AI automation and website development.
            NexoraTech is his personal platform for ideas, research and practical product concepts.
          </p>
          <div className="skills expertise" aria-label="Areas of capability">
            {capabilities.map((item) => <span key={item}>{item}</span>)}
          </div>
          <Link className="button button-secondary about-button" href="/about">Read Naser&apos;s profile</Link>
        </div>
      </div>
    </section>
  );
}

export function Collaboration() {
  return (
    <section className="section collaboration">
      <div className="container-shell collaboration-inner">
        <span className="eyebrow">Start a conversation</span>
        <h2 className="section-title">Have an Idea Worth Building?</h2>
        <p className="section-copy">
          Share the challenge, opportunity or product idea you are thinking about.
        </p>
        <div className="collaboration-actions">
          <Link className="button button-primary" href="/contact">Share an Idea</Link>
          <Link className="button button-secondary" href="/projects">Explore Project Thinking</Link>
        </div>
      </div>
    </section>
  );
}

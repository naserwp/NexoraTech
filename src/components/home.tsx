import Image from "next/image";
import { articleIdeas, explorationAreas, navigation, talentSkills } from "@/data/content";
import { Brand } from "./brand";
import { MobileMenu, ProjectGrid } from "./interactive";
import "./home.css";

export function AnnouncementBar() {
  return (
    <div className="announcement">
      <span>Exploring practical ideas in AI, automation, business and digital products.</span>
      <a href="#ideas">View Latest Ideas →</a>
    </div>
  );
}

export function Header() {
  return (
    <>
      <a className="skip-link" href="#main-content">Skip to content</a>
      <header className="site-header">
        <div className="container-shell header-inner">
          <a href="#home" className="brand-link" aria-label="NexoraTech home">
            <Brand />
          </a>
          <nav className="desktop-nav" aria-label="Primary navigation">
            {navigation.map((item) => (
              <a key={item.href} href={item.href}>{item.label}</a>
            ))}
          </nav>
          <a className="button button-orange header-cta" href="#collaborate">
            Work With NexoraTech
          </a>
          <MobileMenu />
        </div>
      </header>
    </>
  );
}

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
            NexoraTech brings together the technology platforms, AI automations,
            business systems and experimental ideas built and managed by Naser Hossain.
          </p>
          <div className="hero-actions">
            <a className="button button-primary" href="#projects">Explore My Projects <b>→</b></a>
            <a className="button button-secondary" href="#ideas">View Ideas &amp; Articles</a>
          </div>
          <a className="talent-link" href="#careers">
            Developer? Join the NexoraTech Talent Network <span>→</span>
          </a>
        </div>
        <div className="hero-visual" aria-label="NexoraTech technology network">
          <div className="visual-glow" />
          <div className="monogram-card panel">
            <Image src="/nexora-mark.svg" alt="NexoraTech N monogram" width={260} height={260} priority />
            {["AI", "SaaS", "Automation", "Business", "Mobile", "Web"].map((node, index) => (
              <span className={`node node-${index + 1}`} key={node}>{node}</span>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

export function Projects() {
  return (
    <section className="section projects-section" id="projects">
      <div className="container-shell">
        <div className="section-heading">
          <span className="eyebrow">Selected work</span>
          <h2 className="section-title">Projects I&apos;m Building, Managing &amp; Exploring</h2>
          <p className="section-copy">
            Practical platforms, experiments and systems at different stages of development.
          </p>
        </div>
        <ProjectGrid />
      </div>
    </section>
  );
}

export function Exploration() {
  return (
    <section className="section exploration" id="exploration">
      <div className="container-shell">
        <div className="section-heading">
          <span className="eyebrow">What NexoraTech explores</span>
          <h2 className="section-title">Technology with a practical destination.</h2>
          <p className="section-copy">
            Six connected areas where ideas can become useful products, services and systems.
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

export function Ideas() {
  return (
    <section className="section ideas-section" id="ideas">
      <div className="container-shell">
        <div className="section-heading">
          <span className="eyebrow">Founder notebook</span>
          <h2 className="section-title">Ideas, Lessons &amp; Experiments</h2>
          <p className="section-copy">
            Future writing about AI, systems, technology operations and moving from an idea to a working product.
          </p>
        </div>
        <div className="articles-grid">
          {articleIdeas.map((article, index) => (
            <article className={`article-card panel article-${index + 1}`} key={article.title}>
              <div>
                <span className="article-category">{article.category}</span>
                <span className="placeholder-badge">Coming soon</span>
              </div>
              <h3 className="card-title">{article.title}</h3>
              <p>{article.excerpt}</p>
              <span className="coming-link">Article in preparation</span>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

export function TalentNetwork() {
  return (
    <section className="section talent-section" id="careers">
      <div className="container-shell talent-layout panel">
        <div className="talent-copy">
          <span className="eyebrow">Future collaboration network</span>
          <h2 className="section-title">Build With NexoraTech</h2>
          <p className="section-copy">
            Join a future network of developers, designers and technology specialists who may collaborate on NexoraTech projects.
          </p>
          <p className="availability-note">
            There may not always be an active vacancy. Profiles will be welcomed when the talent portal opens.
          </p>
          <div className="skills" aria-label="Skills of interest">
            {talentSkills.map((skill) => <span key={skill}>{skill}</span>)}
          </div>
          <div className="talent-actions">
            <span className="button button-orange button-disabled" aria-disabled="true">Join the Talent Network — Coming soon</span>
            <span className="button button-secondary button-disabled" aria-disabled="true">View Opportunities</span>
          </div>
        </div>
        <div className="profile-preview" aria-label="Talent profile form preview">
          <div className="preview-head">
            <span>Talent profile preview</span>
            <b>Coming soon</b>
          </div>
          <div className="preview-row">
            <span>Name</span><span>Email</span>
          </div>
          <div className="preview-field"><span>Primary skill</span></div>
          <div className="preview-row">
            <span>Experience</span><span>Availability</span>
          </div>
          <div className="preview-field preview-area"><span>Introduction</span></div>
          <div className="preview-upload">Resume upload</div>
        </div>
      </div>
    </section>
  );
}

export function Reviews() {
  return (
    <section className="section reviews-section" id="reviews">
      <div className="container-shell">
        <div className="section-heading">
          <span className="eyebrow">Independent notes</span>
          <h2 className="section-title">Global Tools &amp; Website Reviews</h2>
          <p className="section-copy">
            Honest, practical reviews will appear here only after the tools have been evaluated.
          </p>
        </div>
        <div className="placeholder-grid">
          {["AI & Automation Tools", "Business Software", "Creator & Web Platforms"].map((name) => (
            <article className="placeholder-card panel" key={name}>
              <span className="placeholder-icon" aria-hidden="true">R</span>
              <span className="placeholder-badge">Review coming soon</span>
              <h3 className="card-title">{name}</h3>
              <p>No rating or verdict is shown until a real review is published.</p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

export function Coupons() {
  return (
    <section className="section coupons-section" id="coupons">
      <div className="container-shell">
        <div className="section-heading">
          <span className="eyebrow">Verified recommendations only</span>
          <h2 className="section-title">Coupons &amp; Recommended Offers</h2>
          <p className="section-copy">
            Useful offers will be listed here after codes, terms and availability have been verified.
          </p>
        </div>
        <div className="coupon-placeholder panel">
          <div className="coupon-copy">
            <span className="placeholder-badge">Coming soon</span>
            <h3 className="card-title">No active coupon codes yet</h3>
            <p>Future offers will include a verified date, expiry information and a clear active or expired status.</p>
          </div>
          <div className="coupon-code" aria-label="Coupon code placeholder">
            <span>CODE PENDING</span>
            <span className="button button-orange button-disabled" aria-disabled="true">Copy Code</span>
          </div>
        </div>
        <p className="disclosure">
          Some links may be affiliate links. If you make a purchase through these links, I may earn a commission at no additional cost to you.
        </p>
      </div>
    </section>
  );
}

export function About() {
  const expertise = [
    "Product Development", "Technical Operations", "AI Automation",
    "Project Management", "Business Systems", "Digital Strategy",
  ];
  return (
    <section className="section about-section" id="about">
      <div className="container-shell about-layout">
        <div className="portrait-placeholder panel" role="img" aria-label="Temporary portrait placeholder for Naser Hossain">
          <div className="portrait-monogram">NH</div>
          <span>Portrait placeholder</span>
          <small>Real photograph to be supplied</small>
        </div>
        <div className="about-copy">
          <span className="eyebrow">About the founder</span>
          <h2 className="section-title">The Person Behind NexoraTech</h2>
          <p className="section-copy">
            I&apos;m Naser Hossain, a technology and operations professional working across product development, AI automation, business systems and digital project management. NexoraTech brings together the products I build, the ideas I explore and the people I may collaborate with next.
          </p>
          <div className="skills expertise" aria-label="Areas of expertise">
            {expertise.map((item) => <span key={item}>{item}</span>)}
          </div>
        </div>
      </div>
    </section>
  );
}

export function Collaboration() {
  return (
    <section className="section collaboration" id="collaborate">
      <div className="container-shell collaboration-inner">
        <span className="eyebrow">Start a conversation</span>
        <h2 className="section-title">Have an Idea Worth Building?</h2>
        <p className="section-copy">
          Share the challenge, opportunity or product idea you are thinking about.
        </p>
        <div className="collaboration-actions">
          <a className="button button-primary" href="mailto:hello@nexoratech.pro.bd?subject=I have an idea for NexoraTech">Share an Idea</a>
          <a className="button button-secondary" href="mailto:hello@nexoratech.pro.bd?subject=Project discussion">Discuss a Project</a>
        </div>
      </div>
    </section>
  );
}

export function Newsletter() {
  return (
    <section className="newsletter" aria-labelledby="newsletter-title">
      <div className="container-shell newsletter-inner panel">
        <div>
          <span className="eyebrow">Updates, when ready</span>
          <h2 id="newsletter-title" className="card-title">Follow the Next NexoraTech Idea</h2>
          <p>Newsletter signup will be connected in a later phase. No email is collected yet.</p>
        </div>
        <div className="newsletter-preview" aria-label="Newsletter form preview">
          <span>Email address</span>
          <span className="button button-primary button-disabled" aria-disabled="true">Notify Me — Coming soon</span>
        </div>
      </div>
    </section>
  );
}

export function Footer() {
  return (
    <footer className="footer">
      <div className="container-shell">
        <div className="footer-grid">
          <div className="footer-brand">
            <Brand />
            <p>A personal technology and innovation platform by Naser Hossain.</p>
            <span>Based in Bangladesh. Building for a global audience.</span>
          </div>
          <div>
            <h2>Explore</h2>
            {navigation.slice(1, 5).map((item) => <a key={item.href} href={item.href}>{item.label}</a>)}
          </div>
          <div>
            <h2>Connect</h2>
            <a href="#careers">Careers</a>
            <a href="#about">About</a>
            <a href="mailto:hello@nexoratech.pro.bd">Contact</a>
          </div>
          <div>
            <h2>Legal</h2>
            <span>Privacy — Coming soon</span>
            <span>Terms — Coming soon</span>
            <a href="#coupons">Affiliate Disclosure</a>
          </div>
        </div>
        <div className="footer-bottom">
          <span>© 2026 NexoraTech. All rights reserved.</span>
          <a href="#home">Back to top ↑</a>
        </div>
      </div>
    </footer>
  );
}

"use client";

import { useEffect, useState, type CSSProperties } from "react";
import { navigation, projects } from "@/data/content";

export function MobileMenu() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const close = () => setOpen(false);
    window.addEventListener("resize", close);
    return () => window.removeEventListener("resize", close);
  }, []);

  return (
    <div className="mobile-menu">
      <button
        className="menu-button"
        type="button"
        aria-expanded={open}
        aria-controls="mobile-navigation"
        aria-label={open ? "Close navigation menu" : "Open navigation menu"}
        onClick={() => setOpen((current) => !current)}
      >
        <span aria-hidden="true">{open ? "×" : "☰"}</span>
      </button>
      <div
        id="mobile-navigation"
        className="mobile-navigation"
        data-open={open}
      >
        <nav aria-label="Mobile navigation">
          {navigation.map((item) => (
            <a key={item.href} href={item.href} onClick={() => setOpen(false)}>
              {item.label}
            </a>
          ))}
        </nav>
        <a className="button button-orange" href="#collaborate" onClick={() => setOpen(false)}>
          Work With NexoraTech
        </a>
      </div>
    </div>
  );
}

const filters = [
  "All",
  "AI & Automation",
  "Business Platforms",
  "Web & Mobile",
  "E-commerce",
  "Experiments",
] as const;

export function ProjectGrid() {
  const [active, setActive] = useState<(typeof filters)[number]>("All");
  const visible =
    active === "All" ? projects : projects.filter((project) => project.filter === active);

  return (
    <>
      <div className="project-filters" aria-label="Filter projects">
        {filters.map((filter) => (
          <button
            key={filter}
            type="button"
            className="filter"
            data-active={active === filter}
            aria-pressed={active === filter}
            onClick={() => setActive(filter)}
          >
            {filter}
          </button>
        ))}
      </div>
      <div className="project-grid" aria-live="polite">
        {visible.map((project, index) => (
          <article
            className={`project-card panel project-card-${index % 4}`}
            key={project.name}
            style={{ "--accent": project.accent } as CSSProperties}
          >
            <div className="project-art" aria-hidden="true">
              <span>{project.name.slice(0, 2).toUpperCase()}</span>
            </div>
            <div className="project-content">
              <div className="project-meta">
                <span>{project.category}</span>
                <span className="status" data-status={project.status}>
                  {project.status}
                </span>
              </div>
              <h3 className="card-title">{project.name}</h3>
              <p>{project.description}</p>
              <div className="tags" aria-label={`${project.name} technologies`}>
                {project.tags.map((tag) => (
                  <span key={tag}>{tag}</span>
                ))}
              </div>
              <span className="coming-link">Project details coming soon ↗</span>
            </div>
          </article>
        ))}
      </div>
    </>
  );
}

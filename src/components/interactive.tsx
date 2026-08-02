"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { navigation } from "@/data/content";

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
      <div id="mobile-navigation" className="mobile-navigation" data-open={open}>
        <nav aria-label="Mobile navigation">
          {navigation.map((item) => (
            <Link key={item.href} href={item.href} onClick={() => setOpen(false)}>
              {item.label}
            </Link>
          ))}
        </nav>
        <Link className="button button-orange" href="/contact" onClick={() => setOpen(false)}>
          Start a Conversation
        </Link>
      </div>
    </div>
  );
}

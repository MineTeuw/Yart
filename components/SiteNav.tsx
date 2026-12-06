"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { LayoutDashboard, Menu, MessageCircle, Snowflake, X } from "lucide-react";
import { Brand } from "./Logo";
import { site } from "@/lib/config";

const links = [
  { href: "/#features", label: "Features" },
  { href: "/#showcase", label: "Showcase" },
  { href: "/#gallery", label: "GUI" },
  { href: "/#plus", label: "Yart+" },
  { href: "/#faq", label: "FAQ" },
];

export default function SiteNav() {
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [open]);

  return (
    <>
      <header className={`nav ${scrolled ? "is-scrolled" : ""} ${open ? "is-open" : ""}`}>
        <div className="nav-inner">
          <Brand size={46} />

          <nav className="nav-links" aria-label="Primary">
            {links.map((link) => (
              <Link key={link.href} href={link.href} className="nav-link">
                {link.label}
              </Link>
            ))}
          </nav>

          <div className="nav-actions">
            <a
              href={site.discord}
              target="_blank"
              rel="noreferrer"
              className="icon-btn discord-icon"
              aria-label="Join the Yart Discord"
              title="Join the Discord"
            >
              <MessageCircle size={17} />
            </a>
            <Link href="/dashboard" className="btn btn-primary btn-sm nav-dashboard">
              <LayoutDashboard size={15} />
              Dashboard
            </Link>
            <button
              type="button"
              className="icon-btn nav-burger"
              aria-label={open ? "Close menu" : "Open menu"}
              aria-expanded={open}
              onClick={() => setOpen((value) => !value)}
            >
              {open ? <X size={20} /> : <Menu size={20} />}
            </button>
          </div>
        </div>
        <div className="nav-frost" aria-hidden="true" />
      </header>

      <div className={`mobile-menu ${open ? "is-open" : ""}`} aria-hidden={!open}>
        <div className="mobile-menu-inner">
          <div className="mobile-menu-head">
            <span className="eyebrow">
              <Snowflake size={13} /> Winter menu
            </span>
          </div>
          {links.map((link, index) => (
            <Link
              key={link.href}
              href={link.href}
              className="mobile-link"
              style={{ transitionDelay: open ? `${index * 45}ms` : "0ms" }}
              onClick={() => setOpen(false)}
            >
              <span>{link.label}</span>
              <span className="mobile-link-index">0{index + 1}</span>
            </Link>
          ))}
          <div className="mobile-menu-actions">
            <Link href="/dashboard" className="btn btn-primary" onClick={() => setOpen(false)}>
              <LayoutDashboard size={16} /> Open dashboard
            </Link>
            <a href={site.discord} target="_blank" rel="noreferrer" className="btn btn-discord">
              <MessageCircle size={16} /> Join Discord
            </a>
          </div>
          <p className="mobile-menu-foot">
            <Snowflake size={13} /> Yart Client · v{site.version} · {site.minecraft}
          </p>
        </div>
      </div>
    </>
  );
}

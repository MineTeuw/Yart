import Link from "next/link";
import { MessageCircle, Snowflake } from "lucide-react";
import { Brand } from "./Logo";
import { site } from "@/lib/config";

export default function SiteFooter() {
  return (
    <footer className="footer">
      <div className="container">
        <div className="footer-grid">
          <div className="footer-brand">
            <Brand size={50} />
            <p className="footer-tagline">
              A Minecraft client with a little Christmas magic. Built for Fabric {site.minecraft},
              sharpened for the endgame.
            </p>
            <div className="footer-badges">
              <span className="badge badge-ice">
                <Snowflake size={12} /> Winter {site.year}
              </span>
              <span className="badge">v{site.version}</span>
              <span className="badge">Fabric {site.minecraft}</span>
            </div>
          </div>

          <div className="footer-col">
            <h3>Explore</h3>
            <Link href="/#features">Features</Link>
            <Link href="/#showcase">Showcase</Link>
            <Link href="/#gallery">GUI gallery</Link>
            <Link href="/#plus">Yart+</Link>
            <Link href="/#faq">FAQ</Link>
          </div>

          <div className="footer-col">
            <h3>Community</h3>
            <Link href="/dashboard">Dashboard</Link>
            <Link href="/store">Buy Yart+</Link>
            <a href={site.discord} target="_blank" rel="noreferrer">
              Discord <MessageCircle size={13} />
            </a>
            <Link href="/dashboard">Download client</Link>
          </div>
        </div>

        <div className="footer-bottom">
          <p>
            © {site.year} {site.name}. All rights reserved.
          </p>
          <p className="footer-disclaimer">
            Not affiliated with Mojang Studios or Microsoft. Minecraft is a trademark of Mojang
            Studios.
          </p>
          <p className="footer-made">
            <Snowflake size={13} /> Made for the winter grind
          </p>
        </div>
      </div>
    </footer>
  );
}

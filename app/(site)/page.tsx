import Link from "next/link";
import {
  ArrowRight,
  BadgeCheck,
  Check,
  ChevronRight,
  CircleDollarSign,
  Download,
  Ellipsis,
  Eye,
  FolderOpen,
  Gift,
  Globe,
  KeyRound,
  LayoutDashboard,
  MapPin,
  MessageCircle,
  Play,
  Settings,
  ShieldCheck,
  Snowflake,
  Sparkles,
  Swords,
  Users,
  Zap,
} from "lucide-react";
import LightString from "@/components/LightString";
import Gallery from "@/components/Gallery";
import AdventGrid from "@/components/AdventGrid";
import FAQ from "@/components/FAQ";
import { modules, site } from "@/lib/config";

const categoryIcons = {
  Combat: Swords,
  "Base Finding": MapPin,
  Render: Eye,
  Visuals: Sparkles,
  World: Globe,
  Misc: Ellipsis,
  Client: Settings,
  Friends: Users,
  Configs: FolderOpen,
} as const;

const categoryChips: Record<string, string[]> = {
  Combat: ["Auto Totem", "Auto Crystal", "Anchor Macro", "Kill Aura"],
  "Base Finding": ["Block Entity Debug", "Light ESP", "Sus Chunks"],
  Render: ["Storage ESP", "Player ESP", "Name Tags"],
  Visuals: ["Knife", "3D Character", "Atmosphere", "Emotes"],
  World: ["Gamma", "Weather"],
  Misc: ["Fast Place", "Auto Tool", "Freecam"],
  Client: ["Friends", "Discord Presence", "HUD"],
  Friends: ["Middle Click", "Don't Attack"],
  Configs: ["Share Config", "Load Config"],
};

const showcasePoints = [
  { icon: LayoutDashboard, title: "One clean ClickGUI", text: "Nine categories, searchable, fast, and actually readable." },
  { icon: Swords, title: "Combat that feels human", text: "Totems, crystals, anchors and swaps with the timing built in." },
  { icon: Eye, title: "Render without the clutter", text: "Only the ESP you want, in the colors you choose." },
  { icon: Snowflake, title: "A winter coat", text: "Snow, lights and a festive UI that does not get in the way." },
];

export default function HomePage() {
  return (
    <>
      <section className="hero">
        <LightString count={22} />
        <div className="hero-glow" aria-hidden="true" />
        <div className="hero-snow-hills" aria-hidden="true">
          <svg viewBox="0 0 1440 260" preserveAspectRatio="none">
            <path d="M0 190C180 120 300 210 470 150s260-10 420 30 300-70 550-30v110H0Z" fill="rgba(12,18,36,.85)" />
            <path d="M0 230C210 160 330 250 520 195s280 5 430 40 300-50 490-20v45H0Z" fill="rgba(6,9,18,.95)" />
          </svg>
        </div>

        <div className="container hero-grid">
          <div className="hero-copy-wrap" data-reveal>
            <span className="hero-eyebrow">
              <span className="hero-eyebrow-dot" />
              Winter drop · v{site.version} · Fabric {site.minecraft}
            </span>
            <h1>
              Own the night.
              <span className="grad">Rule the winter.</span>
            </h1>
            <p className="hero-copy">
              Yart Client is a next-generation Minecraft client with 70 modules, a clean ClickGUI
              and a Christmas coat. Built for Fabric {site.minecraft}. Ready for the endgame.
            </p>

            <div className="hero-ctas">
              <Link href="/dashboard" className="btn btn-primary btn-lg">
                <KeyRound size={17} /> Enter dashboard
              </Link>
              <Link href="#showcase" className="btn btn-ghost btn-lg">
                <Play size={16} /> Watch showcase
              </Link>
            </div>

            <div className="hero-meta">
              <span>
                <ShieldCheck size={14} /> 70 modules
              </span>
              <span>
                <Snowflake size={14} /> Fabric {site.minecraft}
              </span>
              <span>
                <Download size={14} /> Direct download
              </span>
            </div>

            <div className="hero-proof">
              <span className="hero-proof-avatars" aria-hidden="true">
                <i />
                <i />
                <i />
                <i />
              </span>
              <span>
                Built for the community · <a href={site.discord} target="_blank" rel="noreferrer">discord.gg/yartclient</a>
              </span>
            </div>
          </div>

          <div className="hero-visual" data-reveal style={{ "--delay": "120ms" } as React.CSSProperties}>
            <div className="hero-ring" aria-hidden="true" />
            <div className="hero-shot">
              <img
                src="/assets/gui/combat-cutout.png"
                alt="The Yart Client Combat ClickGUI with auto totem, crystals, anchors, aim assist and kill aura"
                width={1004}
                height={662}
                fetchPriority="high"
              />
            </div>

            <div className="hero-float hero-float-a">
              <ShieldCheck size={16} />
              <div>
                <strong>70+</strong>
                <span>modules</span>
              </div>
            </div>
            <div className="hero-float hero-float-b">
              <Snowflake size={16} />
              <div>
                <strong>v{site.version}</strong>
                <span>winter build</span>
              </div>
            </div>
            <div className="hero-float hero-float-c">
              <Zap size={16} />
              <div>
                <strong>Direct</strong>
                <span>download</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      <div className="ticker" aria-hidden="true">
        <div className="ticker-track">
          {[0, 1].map((copy) => (
            <div className="ticker-group" key={copy}>
              {["Combat", "Render", "Visuals", "World", "Misc", "Client", "Base Finding", "Friends", "Configs"].map((item) => (
                <span className="ticker-item" key={`${copy}-${item}`}>
                  <Snowflake size={12} /> {item}
                </span>
              ))}
            </div>
          ))}
        </div>
      </div>

      <section className="section" id="features">
        <div className="container">
          <div className="section-head" data-reveal>
            <div>
              <span className="eyebrow">
                <Snowflake size={12} /> The arsenal
              </span>
              <h2 className="section-title">Every edge, wrapped in frost.</h2>
            </div>
            <p className="section-sub">
              Nine categories. Seventy modules. A ClickGUI that stays out of your way until you
              need it. Hover the cards to see what is inside.
            </p>
          </div>

          <div className="bento">
            {modules.map((module, index) => {
              const Icon = categoryIcons[module.name as keyof typeof categoryIcons];
              const large = module.name === "Combat" || module.name === "Visuals";
              return (
                <article
                  className={`feature-card glass ${large ? "feature-large" : ""}`}
                  key={module.name}
                  data-reveal
                  style={{ "--delay": `${index * 45}ms` } as React.CSSProperties}
                >
                  <div className="feature-top">
                    <span className="feature-icon">
                      <Icon size={19} />
                    </span>
                    <span className="feature-count">{module.count > 0 ? `${module.count} modules` : "Utility"}</span>
                  </div>
                  <h3>{module.name}</h3>
                  <p>{module.blurb}</p>
                  <div className="feature-chips">
                    {categoryChips[module.name].map((chip) => (
                      <span key={chip}>{chip}</span>
                    ))}
                  </div>
                  <span className="feature-shine" aria-hidden="true" />
                </article>
              );
            })}

            <article className="feature-cta glass" data-reveal>
              <span className="feature-cta-icon">
                <MessageCircle size={22} />
              </span>
              <h3>The best module is the community.</h3>
              <p>Configs, clips, tickets and the winter event. Come freeze with us.</p>
              <a href={site.discord} target="_blank" rel="noreferrer" className="btn btn-discord btn-sm">
                <MessageCircle size={14} /> Join Discord
              </a>
            </article>
          </div>
        </div>
      </section>

      <section className="section showcase-section" id="showcase">
        <div className="container">
          <div className="section-head" data-reveal>
            <div>
              <span className="eyebrow">
                <Play size={12} /> In motion
              </span>
              <h2 className="section-title">See it in motion.</h2>
            </div>
            <p className="section-sub">
              A quick tour of the ClickGUI, the combat suite and the winter visuals. Sound on.
            </p>
          </div>

          <div className="showcase-grid">
            <div className="video-frame glass" data-reveal>
              <div className="video-frame-top">
                <span className="window-dots" aria-hidden="true">
                  <i />
                  <i />
                  <i />
                </span>
                <span className="mono">yart-showcase.mp4</span>
                <span className="badge badge-ice">
                  <Snowflake size={11} /> 0:40
                </span>
              </div>
              <video
                controls
                playsInline
                preload="metadata"
                poster="/assets/showcase-poster.jpg"
                className="showcase-video"
              >
                <source src="/assets/showcase.mp4" type="video/mp4" />
                Your browser does not support the video tag.
              </video>
            </div>

            <aside className="showcase-side" data-reveal style={{ "--delay": "100ms" } as React.CSSProperties}>
              <span className="eyebrow">
                <Sparkles size={12} /> What you are seeing
              </span>
              <h3>One menu. Zero clutter.</h3>
              <div className="showcase-list">
                {showcasePoints.map((point) => {
                  const Icon = point.icon;
                  return (
                    <div className="showcase-point" key={point.title}>
                      <span>
                        <Icon size={16} />
                      </span>
                      <div>
                        <strong>{point.title}</strong>
                        <p>{point.text}</p>
                      </div>
                    </div>
                  );
                })}
              </div>
              <a href={site.discord} target="_blank" rel="noreferrer" className="btn btn-ghost btn-block">
                <MessageCircle size={15} /> More clips in Discord
              </a>
            </aside>
          </div>
        </div>
      </section>

      <section className="section" id="gallery">
        <div className="container">
          <div className="section-head" data-reveal>
            <div>
              <span className="eyebrow">
                <LayoutDashboard size={12} /> GUI gallery
              </span>
              <h2 className="section-title">The whole GUI, unwrapped.</h2>
            </div>
            <p className="section-sub">
              Every category, every corner. Click through the screens and see exactly what you are
              installing.
            </p>
          </div>
          <div data-reveal>
            <Gallery />
          </div>
        </div>
      </section>

      <section className="section plus-section" id="plus">
        <div className="container">
          <div className="section-head center" data-reveal>
            <div>
              <span className="eyebrow">
                <Gift size={12} /> Yart+
              </span>
              <h2 className="section-title">Two ways to play.</h2>
            </div>
            <p className="section-sub">
              The client is yours with a license. Yart+ is the one-time upgrade for people who want
              the front of the line.
            </p>
          </div>

          <div className="pricing-grid">
            <article className="price-card glass" data-reveal>
              <div className="price-top">
                <span className="price-icon">
                  <Snowflake size={20} />
                </span>
                <span className="badge">Included</span>
              </div>
              <h3>Yart</h3>
              <p className="price-copy">Everything you need to load in and own the map.</p>
              <div className="price-line">
                <span className="price">$0</span>
                <span className="price-note">with your license</span>
              </div>
              <ul className="perk-list">
                <li><Check size={14} /> All 70 modules</li>
                <li><Check size={14} /> Full ClickGUI and HUD</li>
                <li><Check size={14} /> Config codes</li>
                <li><Check size={14} /> Direct client download</li>
                <li><Check size={14} /> Discord community</li>
              </ul>
              <Link href="/dashboard" className="btn btn-ghost btn-block">
                Open dashboard <ArrowRight size={15} />
              </Link>
            </article>

            <article className="price-card price-plus glass" data-reveal style={{ "--delay": "90ms" } as React.CSSProperties}>
              <div className="price-top">
                <span className="price-icon gold">
                  <Sparkles size={20} />
                </span>
                <span className="badge badge-gold">Best value</span>
              </div>
              <h3>Yart+</h3>
              <p className="price-copy">The winter upgrade. One payment, no subscription.</p>
              <div className="price-line">
                <span className="price">${site.priceUsd}</span>
                <span className="price-note">one-time · USD</span>
              </div>
              <ul className="perk-list">
                <li><Check size={14} /> Everything in Yart</li>
                <li><Check size={14} /> Priority support</li>
                <li><Check size={14} /> Priority verification</li>
                <li><Check size={14} /> Yart+ profile badge</li>
                <li><Check size={14} /> One-time Yart+ key</li>
              </ul>
              <Link href="/store" className="btn btn-gold btn-block">
                <Gift size={16} /> Buy Yart+ · ${site.priceUsd}
              </Link>
              <div className="crypto-row" aria-label="Accepted crypto">
                <span>₿</span>
                <span>Ξ</span>
                <span>Ł</span>
                <span>◎</span>
                <em>BTC · ETH · LTC · SOL</em>
              </div>
              <p className="price-fine">
                <Snowflake size={12} /> Manual verification. One purchase at a time — if someone is
                ahead of you, you wait in line.
              </p>
            </article>
          </div>

          <div className="plus-note" data-reveal>
            <CircleDollarSign size={16} />
            <span>
              Pay with crypto, paste the transaction ID, and the queue verifies one payment at a
              time. No card details, no subscriptions.
            </span>
            <Link href="/store">
              Open checkout <ChevronRight size={14} />
            </Link>
          </div>
        </div>
      </section>

      <section className="section advent-section">
        <div className="container">
          <div className="section-head" data-reveal>
            <div>
              <span className="eyebrow">
                <Gift size={12} /> 12 days of Yart
              </span>
              <h2 className="section-title">A little gift behind every door.</h2>
            </div>
            <p className="section-sub">
              Twelve modules, twelve reasons to load in. Hover a door to open it.
            </p>
          </div>
          <div data-reveal>
            <AdventGrid />
          </div>
        </div>
      </section>

      <section className="section" id="faq">
        <div className="container faq-grid">
          <div className="faq-main" data-reveal>
            <span className="eyebrow">
              <Snowflake size={12} /> FAQ
            </span>
            <h2 className="section-title">Cold questions, warm answers.</h2>
            <FAQ />
          </div>
          <aside className="faq-side glass" data-reveal style={{ "--delay": "80ms" } as React.CSSProperties}>
            <span className="faq-side-icon">
              <MessageCircle size={22} />
            </span>
            <h3>Still frozen?</h3>
            <p>
              Open a ticket in the Discord. A human will help with keys, installs, payments or
              configs.
            </p>
            <a href={site.discord} target="_blank" rel="noreferrer" className="btn btn-discord btn-block">
              <MessageCircle size={16} /> Join Discord
            </a>
            <span className="discord-handle">{site.discordHandle}</span>
            <div className="faq-side-divider" />
            <div className="faq-side-mini">
              <BadgeCheck size={16} />
              <span>70 modules · Fabric {site.minecraft}</span>
            </div>
            <div className="faq-side-mini">
              <Download size={16} />
              <span>Direct jar download · no redirects</span>
            </div>
            <div className="faq-side-mini">
              <Gift size={16} />
              <span>Yart+ is a one-time $10 upgrade</span>
            </div>
          </aside>
        </div>
      </section>

      <section className="section discord-section">
        <div className="container">
          <div className="discord-cta glass" data-reveal>
            <LightString count={16} />
            <div className="discord-cta-glow" aria-hidden="true" />
            <div className="discord-cta-content">
              <span className="eyebrow">
                <Snowflake size={12} /> The snow is better together
              </span>
              <h2>Join the Yart community.</h2>
              <p>
                Configs, clips, support tickets, giveaways and the winter event. Pull up a chair by
                the fire.
              </p>
              <div className="discord-cta-actions">
                <a href={site.discord} target="_blank" rel="noreferrer" className="btn btn-discord btn-lg">
                  <MessageCircle size={18} /> Join Discord
                </a>
                <span className="mono">{site.discordHandle}</span>
              </div>
            </div>
            <div className="discord-cta-mark" aria-hidden="true">
              <MessageCircle size={88} />
            </div>
          </div>
        </div>
      </section>
    </>
  );
}

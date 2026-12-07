"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  BookOpen,
  Check,
  ChevronRight,
  Copy,
  Download,
  Gift,
  HardDriveDownload,
  KeyRound,
  LogOut,
  MessageCircle,
  MonitorDown,
  PackageCheck,
  ShieldCheck,
  Snowflake,
  Sparkles,
  Users,
  Zap,
} from "lucide-react";
import { Brand, YartMark } from "./Logo";
import CopyButton from "./CopyButton";
import { modules, site } from "@/lib/config";
import {
  isValidLicense,
  normalizeLicenseInput,
} from "@/lib/license";
import type { ChangelogEntry } from "@/lib/types";

export default function DashboardClient() {
  const [mounted, setMounted] = useState(false);
  const [license, setLicense] = useState<string | null>(null);
  const [input, setInput] = useState("");
  const [error, setError] = useState("");
  const [shake, setShake] = useState(false);
  const [plusKey, setPlusKey] = useState<string | null>(null);
  const [plusTicket, setPlusTicket] = useState<string | null>(null);
  const [copiedPlus, setCopiedPlus] = useState(false);
  const [changelog, setChangelog] = useState<ChangelogEntry[]>([]);

  useEffect(() => {
    setMounted(true);
    const storedLicense = localStorage.getItem("yart_license");
    if (storedLicense && isValidLicense(storedLicense)) {
      setLicense(storedLicense);
    }
    const storedPlus = (localStorage.getItem("yart_plus_key") || "").toUpperCase();
    if (storedPlus) {
      setPlusKey(storedPlus);
      if (!storedLicense && isValidLicense(storedPlus)) {
        setInput(storedPlus);
      }
      void fetch("/api/account", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ plusKey: storedPlus }),
      })
        .then((response) => response.json())
        .then((payload) => {
          if (payload?.ok && payload.plus) {
            setPlusKey(payload.plusKey ?? storedPlus);
            setPlusTicket(typeof payload.ticketToken === "string" ? payload.ticketToken : null);
          } else if (payload?.ok && payload.plus === false) {
            localStorage.removeItem("yart_plus_key");
            setPlusKey(null);
            setPlusTicket(null);
          }
        })
        .catch(() => {
          // Keep the local key visible if the lookup is temporarily offline.
        });
    }
    void fetch("/api/content", { cache: "no-store" })
      .then((response) => response.json())
      .then((payload) => {
        if (payload?.ok && Array.isArray(payload.changelog)) {
          setChangelog(payload.changelog as ChangelogEntry[]);
        }
      })
      .catch(() => {
        // The built-in changelog stays visible if content cannot load.
      });
  }, []);

  const login = (event: React.FormEvent) => {
    event.preventDefault();
    const value = normalizeLicenseInput(input);
    if (!isValidLicense(value)) {
      setError("Use the format XXXX-XXXX-XXXX-XXXX with uppercase letters and numbers.");
      setShake(true);
      window.setTimeout(() => setShake(false), 500);
      return;
    }
    localStorage.setItem("yart_license", value);
    setLicense(value);
    setInput("");
    setError("");
  };

  const logout = () => {
    localStorage.removeItem("yart_license");
    localStorage.removeItem("yart_plus_key");
    setLicense(null);
    setPlusKey(null);
    setPlusTicket(null);
    setInput("");
  };

  const copyPlus = async () => {
    if (!plusKey) return;
    try {
      await navigator.clipboard.writeText(plusKey);
      setCopiedPlus(true);
      window.setTimeout(() => setCopiedPlus(false), 1800);
    } catch {
      // The key is visible on screen if the clipboard is unavailable.
    }
  };

  if (!mounted) {
    return (
      <div className="dash-loading">
        <YartMark size={64} withHat />
        <span>Loading your winter dashboard…</span>
      </div>
    );
  }

  if (!license) {
    return (
      <div className="login-shell">
        <div className="login-aurora" aria-hidden="true" />
        <Link href="/" className="login-back">
          <ArrowLeft size={15} /> Back to the winter site
        </Link>
        <div className={`login-card glass ${shake ? "shake" : ""}`}>
          <div className="login-mark">
            <YartMark size={82} withHat />
            <span className="login-snow">
              <Snowflake size={16} />
            </span>
          </div>
          <span className="eyebrow">
            <Snowflake size={12} /> Winter access
          </span>
          <h1>Enter your license key.</h1>
          <p className="login-copy">
            Your key unlocks the dashboard, the direct client download and your Yart+ benefits.
            Enter it in the XXXX-XXXX-XXXX-XXXX format.
          </p>

          <form onSubmit={login} className="login-form">
            <label className="label" htmlFor="license-key">
              License key
            </label>
            <input
              id="license-key"
              className="input license-input"
              value={input}
              onChange={(event) => {
                setInput(normalizeLicenseInput(event.target.value));
                setError("");
              }}
              placeholder="XXXX-XXXX-XXXX-XXXX"
              autoComplete="off"
              spellCheck={false}
              maxLength={19}
              aria-invalid={Boolean(error)}
            />
            {error ? <p className="form-error">{error}</p> : null}
            <button type="submit" className="btn btn-primary btn-lg login-submit">
              <KeyRound size={17} /> Unlock dashboard
            </button>
          </form>

          <div className="login-meta">
            <span>
              <ShieldCheck size={13} /> 70 modules
            </span>
            <span>
              <PackageCheck size={13} /> Fabric {site.minecraft}
            </span>
            <span>
              <Snowflake size={13} /> Winter {site.year}
            </span>
          </div>

          <div className="login-links">
            <a href={site.discord} target="_blank" rel="noreferrer">
              <MessageCircle size={14} /> Get a key in Discord
            </a>
            <Link href="/store">
              <Gift size={14} /> Buy Yart+
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const firstGroup = license.split("-")[0];
  const isDecember = new Date().getMonth() === 11;
  const greeting = isDecember ? "Merry Christmas" : "Welcome back";
  const totalModules = modules.reduce((sum, module) => sum + module.count, 0);

  return (
    <div className="dash-shell">
      <header className="dash-nav">
        <Brand size={44} />
        <div className="dash-nav-actions">
          <Link href="/" className="btn btn-ghost btn-sm">
            <ArrowLeft size={14} /> Back to site
          </Link>
          <a href={site.discord} target="_blank" rel="noreferrer" className="icon-btn" aria-label="Discord">
            <MessageCircle size={17} />
          </a>
          <button type="button" className="btn btn-ghost btn-sm" onClick={logout}>
            <LogOut size={14} /> Log out
          </button>
        </div>
      </header>

      <main className="dash-main-wrap">
        <section className="dash-hero">
          <div>
            <span className="eyebrow">
              <Snowflake size={12} /> {greeting}, {firstGroup}
            </span>
            <h1>Your winter loadout is ready.</h1>
            <p>
              License active. Download the latest Yart build, manage Yart+ and get back into the
              snow.
            </p>
          </div>
          <div className="dash-hero-badges">
            <span className="badge badge-mint">
              <BadgeCheck size={12} /> License active
            </span>
            {plusKey ? (
              <span className="badge badge-gold">
                <Sparkles size={12} /> Yart+ member
              </span>
            ) : (
              <Link href="/store" className="badge badge-gold">
                <Gift size={12} /> Upgrade to Yart+
              </Link>
            )}
          </div>
        </section>

        <div className="dash-grid">
          <div className="dash-column">
            <section className="dash-card download-card">
              <div className="download-top">
                <div className="download-icon">
                  <HardDriveDownload size={26} />
                </div>
                <div>
                  <span className="eyebrow">Direct download</span>
                  <h2>Yart Client v{site.version}</h2>
                  <p>Fabric {site.minecraft} · Windows, macOS and Linux · No redirects.</p>
                </div>
                <span className="badge badge-ice">Latest</span>
              </div>

              <div className="download-meta">
                <div>
                  <span>Version</span>
                  <strong>{site.version}</strong>
                </div>
                <div>
                  <span>Minecraft</span>
                  <strong>{site.minecraft}</strong>
                </div>
                <div>
                  <span>Loader</span>
                  <strong>{site.loader}</strong>
                </div>
                <div>
                  <span>File size</span>
                  <strong>{site.fileSize}</strong>
                </div>
              </div>

              <div className="download-actions">
                <a href={site.downloadPath} download className="btn btn-primary btn-lg">
                  <Download size={17} /> Download Yart Client
                </a>
                <span className="download-note">
                  <ShieldCheck size={14} /> Served directly from this site.
                </span>
              </div>

              <div className="sha-row">
                <span className="mono">SHA-256</span>
                <code className="mono">{site.sha256}</code>
                <CopyButton value={site.sha256} label="Copy hash" className="btn btn-ghost btn-sm" />
              </div>
            </section>

            <section className="dash-card">
              <div className="card-heading">
                <div>
                  <span className="eyebrow">Your arsenal</span>
                  <h3>{totalModules} modules across 9 categories</h3>
                </div>
                <Link href="/#features" className="text-link">
                  Explore features <ChevronRight size={14} />
                </Link>
              </div>
              <div className="arsenal-grid">
                {modules.map((module) => (
                  <div className="arsenal-item" key={module.name}>
                    <span className="arsenal-name">{module.name}</span>
                    <strong>{module.count > 0 ? module.count : "Core"}</strong>
                  </div>
                ))}
              </div>
            </section>

            <section className="dash-card">
              <div className="card-heading">
                <div>
                  <span className="eyebrow">Setup</span>
                  <h3>Four steps to the snow.</h3>
                </div>
                <BookOpen size={20} className="card-heading-icon" />
              </div>
              <ol className="setup-list">
                <li>
                  <span className="setup-num">01</span>
                  <div>
                    <strong>Install Fabric Loader</strong>
                    <p>Use the {site.minecraft} build from fabricmc.net and launch it once.</p>
                  </div>
                </li>
                <li>
                  <span className="setup-num">02</span>
                  <div>
                    <strong>Download the Yart jar</strong>
                    <p>Grab the direct download above. No external page, no waiting room.</p>
                  </div>
                </li>
                <li>
                  <span className="setup-num">03</span>
                  <div>
                    <strong>Drop it into mods</strong>
                    <p>Put the jar in <code className="inline-code">.minecraft/mods</code>.</p>
                  </div>
                </li>
                <li>
                  <span className="setup-num">04</span>
                  <div>
                    <strong>Launch and open the ClickGUI</strong>
                    <p>Use your bind or the on-screen ClickGUI button. Java 21 recommended.</p>
                  </div>
                </li>
              </ol>
            </section>

            <section className="dash-card">
              <div className="card-heading">
                <div>
                  <span className="eyebrow">Changelog</span>
                  <h3>Fresh from the workshop.</h3>
                </div>
                <Zap size={20} className="card-heading-icon" />
              </div>
              <div className="update-list">
                {(changelog.length
                  ? changelog
                  : [
                      {
                        id: "fallback-current",
                        version: `v${site.version}`,
                        title: "Winter release",
                        body: "Full module suite, ClickGUI, config codes and the new dashboard.",
                        date: `Dec ${site.year}`,
                        createdAt: 0,
                      },
                      {
                        id: "fallback-plus",
                        version: "Event",
                        title: "Yart+ launch",
                        body: "Crypto checkout, one-time keys and priority support.",
                        date: `Dec ${site.year}`,
                        createdAt: 0,
                      },
                    ]
                ).map((entry) => (
                  <div className="update-item" key={entry.id}>
                    <span className="update-version">{entry.version}</span>
                    <div>
                      <strong>{entry.title}</strong>
                      <p>{entry.body}</p>
                    </div>
                    <span className="update-date">{entry.date}</span>
                  </div>
                ))}
              </div>
            </section>
          </div>

          <aside className="dash-column">
            <section className="dash-card license-card">
              <div className="card-heading compact">
                <div>
                  <span className="eyebrow">Your license</span>
                  <h3>Active</h3>
                </div>
                <BadgeCheck size={20} className="mint-icon" />
              </div>
              <div className="license-display mono">{license}</div>
              <div className="license-actions">
                <CopyButton value={license} label="Copy key" className="btn btn-ghost btn-sm" />
                <button type="button" className="btn btn-ghost btn-sm" onClick={logout}>
                  <LogOut size={14} /> Log out
                </button>
              </div>
              <p className="card-fine">
                Keep this key private. It is stored in this browser only.
              </p>
            </section>

            <section className={`dash-card plus-card ${plusKey ? "is-active" : ""}`}>
              <div className="plus-glow" aria-hidden="true" />
              <div className="card-heading compact">
                <div>
                  <span className="eyebrow">Yart+</span>
                  <h3>{plusKey ? "Member" : "The winter upgrade"}</h3>
                </div>
                {plusKey ? <Sparkles size={20} className="gold-icon" /> : <Gift size={20} className="gold-icon" />}
              </div>

              {plusKey ? (
                <>
                  <div className="plus-key-display">
                    <span className="mono">{plusKey}</span>
                    <button
                      type="button"
                      className="icon-btn"
                      onClick={() => void copyPlus()}
                      aria-label="Copy Yart+ key"
                    >
                      {copiedPlus ? <Check size={15} /> : <Copy size={15} />}
                    </button>
                  </div>
                  <p className="card-fine">
                    Yart+ is active on this browser. Priority support unlocked.
                  </p>
                  {plusTicket ? (
                    <Link href={`/ticket/${plusTicket}`} className="btn btn-gold btn-block btn-sm">
                      <MessageCircle size={15} /> Open your order ticket
                    </Link>
                  ) : null}
                </>
              ) : (
                <>
                  <p className="plus-copy">
                    One-time $10. Priority support, priority verification and the Yart+ badge. Pay
                    with crypto and verify in the queue. Your key appears automatically in this
                    browser after the order is approved.
                  </p>
                  <Link href="/store" className="btn btn-gold btn-block">
                    <Gift size={16} /> Get Yart+ · ${site.priceUsd}
                  </Link>
                </>
              )}
            </section>

            <section className="dash-card discord-card">
              <div className="discord-card-icon">
                <MessageCircle size={22} />
              </div>
              <h3>Join the community.</h3>
              <p>Tickets, configs, giveaways and the winter event. The fastest way to get help.</p>
              <a href={site.discord} target="_blank" rel="noreferrer" className="btn btn-discord btn-block">
                <MessageCircle size={16} /> Join Discord
              </a>
              <span className="discord-handle">{site.discordHandle}</span>
            </section>

            <section className="dash-card help-card">
              <div className="help-row">
                <Users size={18} />
                <div>
                  <strong>Need a hand?</strong>
                  <p>Open a ticket and a human will help you get sorted.</p>
                </div>
              </div>
              <div className="help-links">
                <a href={site.discord} target="_blank" rel="noreferrer">
                  Discord support <ArrowRight size={13} />
                </a>
                <Link href="/#faq">
                  Read the FAQ <ArrowRight size={13} />
                </Link>
              </div>
            </section>
          </aside>
        </div>

        <div className="dash-bottom">
          <span>
            <Snowflake size={13} /> Yart Client v{site.version} · {site.minecraft} · {site.loader}
          </span>
          <span>
            <MonitorDown size={13} /> Direct downloads, no redirects.
          </span>
        </div>
      </main>
    </div>
  );
}

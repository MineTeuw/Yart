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
  Gamepad2,
  Gift,
  HardDriveDownload,
  KeyRound,
  Loader2,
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
import { isValidAccountName, normalizeAccountKey } from "@/lib/account";
import {
  clearAccount,
  ownerOf,
  readAccount,
  readPlusKey,
  resetForNewAccount,
  savePlusKey,
  takeLegacyPlusKey,
  writeAccount,
} from "@/lib/browser";
import type { ChangelogEntry } from "@/lib/types";

type MemberSession = { name: string; key: string; minecraft?: string };

export default function DashboardClient() {
  const [mounted, setMounted] = useState(false);
  const [account, setAccount] = useState<MemberSession | null>(null);
  const [nameInput, setNameInput] = useState("");
  const [keyInput, setKeyInput] = useState("");
  const [minecraftInput, setMinecraftInput] = useState("");
  const [restoreMode, setRestoreMode] = useState(false);
  const [busy, setBusy] = useState(false);
  const [authError, setAuthError] = useState("");
  const [justClaimed, setJustClaimed] = useState(false);
  const [shake, setShake] = useState(false);
  const [plusKey, setPlusKey] = useState<string | null>(null);
  const [plusTicket, setPlusTicket] = useState<string | null>(null);
  const [copiedPlus, setCopiedPlus] = useState(false);
  const [changelog, setChangelog] = useState<ChangelogEntry[]>([]);
  const [supportMessage, setSupportMessage] = useState("");
  const [supportBusy, setSupportBusy] = useState(false);
  const [supportError, setSupportError] = useState("");

  useEffect(() => {
    setMounted(true);

    const storedAccount = readAccount();
    if (storedAccount) {
      const session: MemberSession = {
        name: storedAccount.name,
        key: normalizeAccountKey(storedAccount.key),
        minecraft: storedAccount.minecraft,
      };
      setAccount(session);
      const owner = ownerOf(session.name);

      // Yart+ is scoped to the signed-in account. A key saved before this
      // ownership tracking existed is validated once and then moved to the
      // account's own slot, so a new account can never inherit it.
      const scopedPlus = readPlusKey(owner);
      if (scopedPlus) {
        setPlusKey(scopedPlus);
      } else {
        const legacyPlus = takeLegacyPlusKey();
        if (legacyPlus) {
          void fetch("/api/account", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ plusKey: legacyPlus }),
          })
            .then((response) => response.json())
            .then((payload) => {
              if (payload?.ok && payload.plus) {
                const key =
                  typeof payload.plusKey === "string" && payload.plusKey
                    ? payload.plusKey
                    : legacyPlus;
                savePlusKey(owner, key);
                setPlusKey(key);
                setPlusTicket(
                  typeof payload.ticketToken === "string" ? payload.ticketToken : null,
                );
              }
            })
            .catch(() => {
              // If the lookup fails the legacy key is simply dropped.
            });
        }
      }

      // Refresh Yart+ state in case staff granted it from the accounts desk.
      void fetch("/api/account/login", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ name: session.name, key: session.key }),
      })
        .then((response) => response.json())
        .then((payload) => {
          if (!payload?.ok) return;
          const minecraft =
            typeof payload.account?.minecraft === "string"
              ? payload.account.minecraft
              : session.minecraft;
          if (minecraft && minecraft !== session.minecraft) {
            const next = { ...session, minecraft };
            writeAccount(next);
            setAccount(next);
          }
          if (typeof payload.account?.plusKey === "string" && payload.account.plusKey) {
            savePlusKey(owner, payload.account.plusKey);
            setPlusKey(payload.account.plusKey);
            setPlusTicket(
              typeof payload.account.ticketToken === "string"
                ? payload.account.ticketToken
                : null,
            );
          }
        })
        .catch(() => {
          // Offline: the stored session still works.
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

  const persistSession = (session: MemberSession) => {
    writeAccount(session);
    setAccount(session);
  };

  const claimName = async (event: React.FormEvent) => {
    event.preventDefault();
    setAuthError("");
    const name = nameInput.trim();
    const minecraft = minecraftInput.trim();
    if (!isValidAccountName(name)) {
      setAuthError("Pick a name with 3-20 letters, numbers or underscores.");
      setShake(true);
      window.setTimeout(() => setShake(false), 500);
      return;
    }
    if (!/^[A-Za-z0-9_]{3,16}$/.test(minecraft)) {
      setAuthError("Enter your Minecraft username (3-16 letters, numbers or underscores).");
      setShake(true);
      window.setTimeout(() => setShake(false), 500);
      return;
    }

    setBusy(true);
    try {
      const response = await fetch("/api/account/claim", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ name, minecraft }),
      });
      const payload = await response.json();
      if (!response.ok || !payload?.ok) {
        setAuthError(
          typeof payload?.error === "string"
            ? payload.error
            : "Could not claim that name. Try again in a moment.",
        );
        setShake(true);
        window.setTimeout(() => setShake(false), 500);
        return;
      }
      // A freshly claimed account starts clean: no leftover checkout state and
      // no Yart+ key from whoever used this browser before.
      resetForNewAccount();
      setPlusKey(null);
      setPlusTicket(null);
      persistSession({
        name: payload.account.name,
        key: payload.account.key,
        minecraft:
          typeof payload.account.minecraft === "string" ? payload.account.minecraft : undefined,
      });
      setNameInput("");
      setMinecraftInput("");
      setJustClaimed(true);
    } catch {
      setAuthError("The site could not be reached. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  };

  const restoreAccount = async (event: React.FormEvent) => {
    event.preventDefault();
    setAuthError("");
    const name = nameInput.trim();
    const key = normalizeAccountKey(keyInput);
    if (!name || !key) {
      setAuthError("Enter your claimed name and your key.");
      return;
    }

    setBusy(true);
    try {
      const response = await fetch("/api/account/login", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ name, key }),
      });
      const payload = await response.json();
      if (!response.ok || !payload?.ok) {
        setAuthError(
          typeof payload?.error === "string"
            ? payload.error
            : "That name and key do not match.",
        );
        setShake(true);
        window.setTimeout(() => setShake(false), 500);
        return;
      }
      persistSession({
        name: payload.account.name,
        key: payload.account.key,
        minecraft:
          typeof payload.account.minecraft === "string" ? payload.account.minecraft : undefined,
      });
      const owner = ownerOf(payload.account.name);
      if (typeof payload.account.plusKey === "string" && payload.account.plusKey) {
        savePlusKey(owner, payload.account.plusKey);
        setPlusKey(payload.account.plusKey);
        setPlusTicket(
          typeof payload.account.ticketToken === "string" ? payload.account.ticketToken : null,
        );
      } else {
        const scoped = readPlusKey(owner);
        if (scoped) {
          setPlusKey(scoped);
          setPlusTicket(null);
        } else {
          const legacy = takeLegacyPlusKey();
          if (legacy) {
            void fetch("/api/account", {
              method: "POST",
              headers: { "content-type": "application/json" },
              body: JSON.stringify({ plusKey: legacy }),
            })
              .then((response) => response.json())
              .then((result) => {
                if (result?.ok && result.plus) {
                  const key =
                    typeof result.plusKey === "string" && result.plusKey
                      ? result.plusKey
                      : legacy;
                  savePlusKey(owner, key);
                  setPlusKey(key);
                  setPlusTicket(
                    typeof result.ticketToken === "string" ? result.ticketToken : null,
                  );
                }
              })
              .catch(() => {
                // The key stays server-side; the dashboard can retry later.
              });
          } else {
            setPlusKey(null);
            setPlusTicket(null);
          }
        }
      }
      setNameInput("");
      setKeyInput("");
      setRestoreMode(false);
    } catch {
      setAuthError("The site could not be reached. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  };

  const logout = () => {
    clearAccount();
    setAccount(null);
    setPlusKey(null);
    setPlusTicket(null);
    setNameInput("");
    setKeyInput("");
    setRestoreMode(false);
    setAuthError("");
    setJustClaimed(false);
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

  const openSupportTicket = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!account || supportBusy) return;
    setSupportError("");

    if (supportMessage.trim().length < 5) {
      setSupportError("Describe what went wrong in a little more detail.");
      return;
    }

    setSupportBusy(true);
    try {
      const response = await fetch("/api/support", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          name: account.name,
          key: account.key,
          message: supportMessage,
        }),
      });
      const payload = await response.json();
      if (!response.ok || !payload.ok) {
        setSupportError(payload.error || "Could not open a ticket right now.");
        return;
      }
      window.location.assign(`/ticket/${payload.token}`);
    } catch {
      setSupportError("Could not reach the ticket service. Try again.");
    } finally {
      setSupportBusy(false);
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

  if (!account) {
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
          <h1>{restoreMode ? "Welcome back." : "Pick a name. Get a key."}</h1>
          <p className="login-copy">
            {restoreMode
              ? "Enter the name you claimed and the numeric key you were given."
              : "No key needed to start. Claim a name that is yours alone and link the Minecraft username you play on. We generate a random numeric key that works as your password and keep it in this browser."}
          </p>

          {restoreMode ? (
            <form onSubmit={restoreAccount} className="login-form">
              <label className="label" htmlFor="account-name">
                Claimed name
              </label>
              <input
                id="account-name"
                className="input"
                value={nameInput}
                onChange={(event) => {
                  setNameInput(event.target.value);
                  setAuthError("");
                }}
                placeholder="Snowman_01"
                autoComplete="username"
                spellCheck={false}
                maxLength={20}
              />
              <label className="label" htmlFor="account-key">
                Access key
              </label>
              <input
                id="account-key"
                className="input license-input"
                value={keyInput}
                onChange={(event) => {
                  setKeyInput(normalizeAccountKey(event.target.value));
                  setAuthError("");
                }}
                placeholder="0000-0000-0000-0000"
                autoComplete="current-password"
                inputMode="numeric"
                spellCheck={false}
                maxLength={19}
                aria-invalid={Boolean(authError)}
              />
              {authError ? <p className="form-error">{authError}</p> : null}
              <button type="submit" className="btn btn-primary btn-lg login-submit" disabled={busy}>
                {busy ? <Loader2 size={17} className="spin" /> : <KeyRound size={17} />} Sign in
              </button>
            </form>
          ) : (
            <form onSubmit={claimName} className="login-form">
              <label className="label" htmlFor="account-name">
                Choose your name
              </label>
              <input
                id="account-name"
                className="input"
                value={nameInput}
                onChange={(event) => {
                  setNameInput(event.target.value);
                  setAuthError("");
                }}
                placeholder="Snowman_01"
                autoComplete="username"
                spellCheck={false}
                maxLength={20}
                aria-invalid={Boolean(authError)}
              />
              <label className="label" htmlFor="account-minecraft">
                Minecraft username
              </label>
              <input
                id="account-minecraft"
                className="input"
                value={minecraftInput}
                onChange={(event) => {
                  setMinecraftInput(event.target.value);
                  setAuthError("");
                }}
                placeholder="Your in-game name"
                autoComplete="off"
                spellCheck={false}
                maxLength={16}
                aria-invalid={Boolean(authError)}
              />
              {authError ? <p className="form-error">{authError}</p> : null}
              <button type="submit" className="btn btn-primary btn-lg login-submit" disabled={busy}>
                {busy ? <Loader2 size={17} className="spin" /> : <Snowflake size={17} />} Claim name
                &amp; get key
              </button>
            </form>
          )}

          <button
            type="button"
            className="login-switch"
            onClick={() => {
              setRestoreMode((current) => !current);
              setAuthError("");
            }}
          >
            {restoreMode ? "Claim a new name instead" : "I already have a key"}
          </button>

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
            <Link href="/store">
              <Gift size={14} /> Buy Yart+
            </Link>
          </div>
        </div>
      </div>
    );
  }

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
          <button type="button" className="btn btn-ghost btn-sm" onClick={logout}>
            <LogOut size={14} /> Log out
          </button>
        </div>
      </header>

      <main className="dash-main-wrap">
        <section className="dash-hero">
          <div>
            <span className="eyebrow">
              <Snowflake size={12} /> {greeting}, {account.name}
            </span>
            <h1>Your winter loadout is ready.</h1>
            <p>
              Signed in. Download the latest Yart build, manage Yart+ and get back into the snow.
            </p>
          </div>
          <div className="dash-hero-badges">
            <span className="badge badge-mint">
              <BadgeCheck size={12} /> Name claimed
            </span>
            {account.minecraft ? (
              <span className="badge badge-ice">
                <Gamepad2 size={12} /> MC {account.minecraft}
              </span>
            ) : null}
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
                <a
                  href={`${site.downloadPath}?u=${encodeURIComponent(account.name)}`}
                  download={`Yart-Client-v${site.version}.jar`}
                  className="btn btn-primary btn-lg"
                >
                  <Download size={17} /> Download Yart Client
                </a>
                <span className="download-note">
                  <ShieldCheck size={14} /> Delivered from GitHub · SHA-256 verified.
                </span>
              </div>
              <p className="download-support">
                Something not working?{" "}
                <a href="#support">Start a live chat</a> and staff will help.
              </p>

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
                  <span className="eyebrow">Your account</span>
                  <h3>{account.name}</h3>
                </div>
                <BadgeCheck size={20} className="mint-icon" />
              </div>
              <div className="license-display mono">{account.key}</div>
              <div className="license-actions">
                <CopyButton value={account.key} label="Copy key" className="btn btn-ghost btn-sm" />
                <button type="button" className="btn btn-ghost btn-sm" onClick={logout}>
                  <LogOut size={14} /> Log out
                </button>
              </div>
              {justClaimed ? (
                <p className="form-success">
                  Name claimed. Your key is saved in this browser — copy it somewhere safe.
                </p>
              ) : null}
              <p className="card-fine">
                This numeric key is your password. Keep it private — you need it to sign in on
                another device.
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
                    with crypto and the site checks the blockchain itself — your key appears here
                    the moment the payment is found.
                  </p>
                  <Link href="/store" className="btn btn-gold btn-block">
                    <Gift size={16} /> Get Yart+ · ${site.priceUsd}
                  </Link>
                </>
              )}
            </section>

            <section className="dash-card support-card" id="support">
              <div className="card-heading compact">
                <div>
                  <span className="eyebrow">Support</span>
                  <h3>Something not working?</h3>
                </div>
                <MessageCircle size={20} className="card-heading-icon" />
              </div>
              <p className="support-copy">
                Download failed, the client won&apos;t launch, or your Yart+ build is missing? Start a
                live chat and staff will answer right here. Free and Yart+ members can both use this.
              </p>
              <form className="support-form" onSubmit={openSupportTicket}>
                <textarea
                  className="input ticket-textarea"
                  value={supportMessage}
                  onChange={(event) => setSupportMessage(event.target.value)}
                  placeholder="What happened? This is the first message of the chat."
                  rows={3}
                  maxLength={4000}
                  aria-label="Support message"
                />
                {supportError ? <p className="form-error">{supportError}</p> : null}
                <button type="submit" className="btn btn-primary btn-block" disabled={supportBusy}>
                  {supportBusy ? <Loader2 size={15} className="spin" /> : <ArrowRight size={15} />}
                  Start live chat
                </button>
              </form>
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
                {plusTicket ? (
                  <Link href={`/ticket/${plusTicket}`}>
                    Open your order ticket <ArrowRight size={13} />
                  </Link>
                ) : (
                  <Link href="/store">
                    Visit the store <ArrowRight size={13} />
                  </Link>
                )}
                <Link href="/support">
                  Start a live chat <ArrowRight size={13} />
                </Link>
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

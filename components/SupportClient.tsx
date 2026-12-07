"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  CheckCircle2,
  Clock3,
  KeyRound,
  Loader2,
  MessageCircle,
  Send,
  Snowflake,
  Ticket,
} from "lucide-react";

type SavedTicket = { token: string; subject: string; at: number };

const MAX_SAVED = 8;

export default function SupportClient() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [key, setKey] = useState("");
  const [contact, setContact] = useState("");
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState<SavedTicket[]>([]);
  const [signedIn, setSignedIn] = useState(false);

  useEffect(() => {
    try {
      const account = JSON.parse(localStorage.getItem("yart_account") || "null") as {
        name?: unknown;
        key?: unknown;
      } | null;
      if (account && typeof account.name === "string") setName(account.name);
      if (account && typeof account.key === "string") {
        setKey(account.key);
        setSignedIn(true);
      }
    } catch {
      // Ignore a malformed session and let the visitor fill the form.
    }

    try {
      const list = JSON.parse(localStorage.getItem("yart_tickets") || "[]");
      if (Array.isArray(list)) {
        setSaved(
          list
            .filter((entry): entry is SavedTicket => typeof entry?.token === "string")
            .slice(0, MAX_SAVED),
        );
      }
    } catch {
      // A corrupted list is not worth blocking the form.
    }
  }, []);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (busy) return;
    setError("");

    if (!name.trim()) {
      setError("Add your name so staff know who they are talking to.");
      return;
    }
    if (message.trim().length < 5) {
      setError("Describe what went wrong in a little more detail.");
      return;
    }
    if (!key.trim() && !contact.trim()) {
      setError("Add a contact (email or other handle) or sign in with your claimed name and key.");
      return;
    }

    setBusy(true);
    try {
      const response = await fetch("/api/support", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ name, key, contact, subject, message }),
      });
      const payload = await response.json();
      if (!response.ok || !payload.ok) {
        setError(payload.error || "Could not open a ticket right now.");
        return;
      }

      const next: SavedTicket[] = [
        { token: payload.token as string, subject: subject.trim() || "Help request", at: Date.now() },
        ...saved.filter((entry) => entry.token !== payload.token),
      ].slice(0, MAX_SAVED);
      localStorage.setItem("yart_tickets", JSON.stringify(next));
      setSaved(next);
      router.push(`/ticket/${payload.token}`);
    } catch {
      setError("Could not reach the ticket service. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="support-grid">
      <section className="dash-card support-panel">
        <div className="support-panel-head">
          <div>
            <span className="eyebrow">
              <Ticket size={12} /> New ticket
            </span>
            <h2>Tell us what happened.</h2>
          </div>
          <span className="badge badge-ice">
            <Clock3 size={12} /> A human replies
          </span>
        </div>

        <form className="support-page-form" onSubmit={submit}>
          <div className="support-row">
            <label className="field">
              <span className="label">Your name</span>
              <input
                className="input"
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="The name you use on the site"
                maxLength={30}
                autoComplete="nickname"
              />
            </label>
            <label className="field">
              <span className="label">
                Contact <em>optional if signed in</em>
              </span>
              <input
                className="input"
                value={contact}
                onChange={(event) => setContact(event.target.value)}
                placeholder="Email or another contact"
                maxLength={80}
              />
            </label>
          </div>

          <label className="field">
            <span className="label">Subject</span>
            <input
              className="input"
              value={subject}
              onChange={(event) => setSubject(event.target.value)}
              placeholder="Download fails, client crashes, key missing…"
              maxLength={100}
            />
          </label>

          <label className="field">
            <span className="label">What went wrong?</span>
            <textarea
              className="input support-textarea"
              value={message}
              onChange={(event) => setMessage(event.target.value)}
              placeholder="What were you doing, what did you expect, and what happened instead? Paste any error text."
              rows={6}
              maxLength={4000}
            />
          </label>

          <div className="support-key-row">
            <label className="field support-key-field">
              <span className="label">
                Account key <em>optional</em>
              </span>
              <input
                className="input mono"
                value={key}
                onChange={(event) => setKey(event.target.value)}
                placeholder="0000-0000-0000-0000"
                maxLength={25}
                autoComplete="off"
              />
            </label>
            <p className="support-key-note">
              {signedIn
                ? "Signed in. This ticket will be linked to your claimed name."
                : "Paste your key to link the ticket to your account, or just leave a contact above."}
            </p>
          </div>

          {error ? <p className="form-error">{error}</p> : null}

          <div className="support-submit-row">
            <span className="support-hint">
              <KeyRound size={13} /> Never share your key anywhere else.
            </span>
            <button type="submit" className="btn btn-primary" disabled={busy}>
              {busy ? <Loader2 size={15} className="spin" /> : <Send size={15} />}
              Open ticket
            </button>
          </div>
        </form>
      </section>

      <aside className="support-side">
        <section className="dash-card support-side-card">
          <span className="support-side-icon">
            <Snowflake size={20} />
          </span>
          <h3>Before you send</h3>
          <ul className="support-checklist">
            <li>Grab the client from your dashboard and try again.</li>
            <li>Include the exact error text if the client crashes.</li>
            <li>Mention your Java version and operating system.</li>
            <li>Yart+ orders: keep the order ticket open too.</li>
          </ul>
          <Link href="/dashboard" className="btn btn-ghost btn-sm btn-block">
            Open dashboard <ArrowRight size={14} />
          </Link>
        </section>

        <section className="dash-card support-side-card">
          <div className="support-side-head">
            <h3>Your recent tickets</h3>
            <MessageCircle size={17} className="card-heading-icon" />
          </div>
          {saved.length ? (
            <div className="support-ticket-list">
              {saved.map((entry) => (
                <Link key={entry.token} href={`/ticket/${entry.token}`} className="support-ticket-item">
                  <span>
                    <strong>{entry.subject}</strong>
                    <em>{new Date(entry.at).toLocaleDateString()}</em>
                  </span>
                  <ArrowRight size={13} />
                </Link>
              ))}
            </div>
          ) : (
            <p className="admin-muted">
              Tickets you open in this browser show up here. Save the link if you switch devices.
            </p>
          )}
        </section>

        <section className="dash-card support-side-card support-side-note">
          <CheckCircle2 size={18} className="mint-icon" />
          <p>
            Buying Yart+? The payment page opens an order ticket automatically after approval — you
            can also use this form for anything else.
          </p>
        </section>
      </aside>
    </div>
  );
}

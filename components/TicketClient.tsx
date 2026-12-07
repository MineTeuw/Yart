"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  Download,
  Loader2,
  Lock,
  Send,
  Snowflake,
} from "lucide-react";
import { Brand } from "./Logo";
import { plusBuildName, site } from "@/lib/config";
import type { PublicTicket, TicketFileMeta } from "@/lib/types";

interface OrderSummary {
  coin: string;
  status: string;
  plusKey?: string;
  contact?: string;
  createdAt: number;
  reviewedAt?: number;
}

const authorLabel: Record<string, string> = {
  admin: "Yart staff",
  buyer: "You",
  system: "Yart",
};

function fileKb(size: number): string {
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${Math.max(1, Math.round(size / 1024))} KB`;
  return `${(size / (1024 * 1024)).toFixed(1)} MB`;
}

export default function TicketClient({ token }: { token: string }) {
  const [ticket, setTicket] = useState<PublicTicket | null>(null);
  const [order, setOrder] = useState<OrderSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  const load = useCallback(async () => {
    try {
      const response = await fetch(`/api/tickets/${encodeURIComponent(token)}`, {
        cache: "no-store",
      });
      const payload = await response.json();
      if (!response.ok || !payload.ok) {
        setError(payload.error || "This ticket could not be found.");
        return;
      }
      setTicket(payload.ticket as PublicTicket);
      setOrder(payload.order as OrderSummary | null);
      setError("");
    } catch {
      setError("Could not reach the ticket service. Check your connection and try again.");
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    const timer = window.setInterval(() => void load(), 10_000);
    return () => window.clearInterval(timer);
  }, [load]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ block: "nearest" });
  }, [ticket?.messages.length]);

  const send = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!message.trim() || sending) return;
    setSending(true);
    setError("");
    try {
      const response = await fetch(`/api/tickets/${encodeURIComponent(token)}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ message }),
      });
      const payload = await response.json();
      if (!response.ok || !payload.ok) {
        setError(payload.error || "Could not send that message.");
        return;
      }
      setTicket(payload.ticket as PublicTicket);
      setMessage("");
    } catch {
      setError("Could not send that message. Try again.");
    } finally {
      setSending(false);
    }
  };

  if (loading) {
    return (
      <div className="dash-loading">
        <Loader2 size={30} className="spin" />
        <span>Opening your ticket…</span>
      </div>
    );
  }

  if (!ticket) {
    return (
      <div className="ticket-shell">
        <header className="dash-nav">
          <Brand size={44} />
          <Link href="/dashboard" className="btn btn-ghost btn-sm">
            <ArrowLeft size={14} /> Dashboard
          </Link>
        </header>
        <main className="ticket-main">
          <section className="dash-card ticket-missing">
            <Lock size={30} className="mint-icon" />
            <h1>Ticket not available.</h1>
            <p>{error || "This link is invalid or the ticket no longer exists."}</p>
            <div className="status-actions">
              <Link href="/store" className="btn btn-ghost">
                Back to store <ArrowRight size={14} />
              </Link>
            </div>
          </section>
        </main>
      </div>
    );
  }

  const closed = ticket.status === "closed";
  const isPlusOrder = Boolean(order && order.status === "approved");

  return (
    <div className="ticket-shell">
      <header className="dash-nav">
        <Brand size={44} />
        <div className="dash-nav-actions">
          <Link href="/dashboard" className="btn btn-ghost btn-sm">
            <ArrowLeft size={14} /> Dashboard
          </Link>
        </div>
      </header>

      <main className="ticket-main">
        <section className="ticket-head">
          <div>
            <span className="eyebrow">
              <Snowflake size={12} /> {order ? "Order support" : "Support ticket"}
            </span>
            <h1>{ticket.subject}</h1>
            <p>
              {isPlusOrder
                ? "Your build is ready below. If anything goes wrong, reply here and staff will help."
                : "Chat directly with the team. Replies refresh automatically, so you can leave this page open."}
            </p>
          </div>
          <span className={`status-badge ${closed ? "rejected" : "approved"}`}>
            {closed ? "Closed" : "Open"}
          </span>
        </section>

        {isPlusOrder ? (
          <section className="dash-card ticket-build">
            <span className="ticket-build-icon">
              <Download size={22} />
            </span>
            <div className="ticket-build-copy">
              <span className="eyebrow">Instant delivery</span>
              <h2>Your Yart+ build is ready.</h2>
              <p>Download it straight from this page. No redirects, no waiting for an upload.</p>
            </div>
            <a
              href={site.downloadPath}
              download={plusBuildName}
              className="btn btn-gold btn-lg"
            >
              <Download size={17} /> Download your build
            </a>
            <span className="ticket-build-meta">
              {plusBuildName} · {site.fileSize} · Fabric {site.minecraft}
            </span>
          </section>
        ) : null}

        <div className="ticket-grid">
          <section className="dash-card ticket-chat">
            <div className="ticket-messages">
              {ticket.messages.map((entry) => (
                <article className={`ticket-message is-${entry.author}`} key={entry.id}>
                  <header>
                    <strong>{authorLabel[entry.author] ?? entry.author}</strong>
                    <time dateTime={new Date(entry.createdAt).toISOString()}>
                      {new Date(entry.createdAt).toLocaleString()}
                    </time>
                  </header>
                  <p>{entry.body}</p>
                </article>
              ))}
              <div ref={bottomRef} />
            </div>

            {ticket.files.length ? (
              <div className="ticket-files">
                <span className="label">Files from staff</span>
                {ticket.files.map((file: TicketFileMeta) => (
                  <a
                    className="ticket-file"
                    key={file.id}
                    href={`/api/tickets/${encodeURIComponent(token)}/files/${file.id}`}
                  >
                    <span className="ticket-file-icon">
                      <Download size={15} />
                    </span>
                    <span>
                      <strong>{file.name}</strong>
                      <em>{fileKb(file.size)} · {new Date(file.createdAt).toLocaleDateString()}</em>
                    </span>
                    <ArrowRight size={14} />
                  </a>
                ))}
              </div>
            ) : null}

            <form className="ticket-reply" onSubmit={send}>
              <label className="label" htmlFor="ticket-message">
                {closed ? "This ticket is closed" : "Reply to the team"}
              </label>
              <textarea
                id="ticket-message"
                className="input ticket-textarea"
                value={message}
                onChange={(event) => setMessage(event.target.value)}
                placeholder={closed ? "Ask staff to reopen this ticket." : "Type your message…"}
                maxLength={4000}
                rows={3}
                disabled={closed || sending}
              />
              {error ? <p className="form-error">{error}</p> : null}
              <div className="ticket-reply-actions">
                <span className="ticket-hint">Messages refresh automatically every 10s.</span>
                <button type="submit" className="btn btn-primary" disabled={closed || sending || !message.trim()}>
                  {sending ? <Loader2 size={15} className="spin" /> : <Send size={15} />}
                  Send message
                </button>
              </div>
            </form>
          </section>

          <aside className="dash-card ticket-order">
            <div className="card-heading compact">
              <div>
                <span className="eyebrow">{order ? "Order" : "Ticket"}</span>
                <h3>{order ? "Yart+ purchase" : "Support details"}</h3>
              </div>
              <BadgeCheck size={20} className="mint-icon" />
            </div>
            {order ? (
              <div className="ticket-order-meta">
                <div>
                  <span>Network</span>
                  <strong>{order.coin.toUpperCase()}</strong>
                </div>
                <div>
                  <span>Placed</span>
                  <strong>{new Date(order.createdAt).toLocaleDateString()}</strong>
                </div>
                {order.plusKey ? (
                  <div>
                    <span>Yart+ key</span>
                    <code className="mono">{order.plusKey}</code>
                  </div>
                ) : null}
                {order.contact ? (
                  <div>
                    <span>Contact</span>
                    <strong>{order.contact}</strong>
                  </div>
                ) : null}
              </div>
            ) : (
              <div className="ticket-order-meta">
                <div>
                  <span>Name</span>
                  <strong>{ticket.memberName ?? "Member"}</strong>
                </div>
                <div>
                  <span>Opened</span>
                  <strong>{new Date(ticket.createdAt).toLocaleDateString()}</strong>
                </div>
                <div>
                  <span>Status</span>
                  <strong>{closed ? "Closed" : "Open"}</strong>
                </div>
              </div>
            )}
            <Link href="/dashboard" className="btn btn-ghost btn-sm btn-block ticket-order-link">
              <Download size={14} /> Get the client from your dashboard
            </Link>
          </aside>
        </div>
      </main>
    </div>
  );
}

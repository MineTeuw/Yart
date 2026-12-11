"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeft,
  BadgeCheck,
  BookOpen,
  CheckCircle2,
  Clock3,
  Copy,
  Download,
  ExternalLink,
  FileUp,
  Loader2,
  LogOut,
  Megaphone,
  MessageSquare,
  RefreshCw,
  Send,
  ShieldCheck,
  Snowflake,
  Sparkles,
  Trash2,
  Users,
  XCircle,
} from "lucide-react";
import { Brand } from "./Logo";
import TicketChat from "./TicketChat";
import { site } from "@/lib/config";
import { explorerUrl, minutesLeft, shortTxid, timeAgo } from "@/lib/format";
import type {
  ChangelogEntry,
  PublicTicket,
  Purchase,
  SiteSettings,
  TicketFileMeta,
} from "@/lib/types";

type Tab = "payments" | "tickets" | "accounts" | "content";

interface AdminData {
  activeId: string | null;
  activePurchase: Purchase | null;
  queue: string[];
  purchases: Purchase[];
  mode: "redis" | "file" | "memory";
}

interface TicketSummary {
  id: string;
  subject: string;
  status: "open" | "closed";
  createdAt: number;
  updatedAt: number;
  messageCount: number;
  memberName: string | null;
  files: TicketFileMeta[];
  lastMessage: string;
  order: {
    id: string;
    coin: string;
    contact?: string;
    plusKey?: string;
    createdAt: number;
  } | null;
}

interface AdminTicketView {
  ticket: PublicTicket;
  order: Purchase | null;
}

interface AdminAccount {
  name: string;
  slug: string;
  key: string;
  minecraft?: string;
  plusKey?: string;
  plusSince?: number;
  createdAt: number;
}

interface ContentData {
  changelog: ChangelogEntry[];
  settings: SiteSettings;
}

function fileKb(size: number): string {
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${Math.max(1, Math.round(size / 1024))} KB`;
  return `${(size / (1024 * 1024)).toFixed(1)} MB`;
}

export default function AdminClient() {
  const [authed, setAuthed] = useState<boolean | null>(null);
  const [password, setPassword] = useState("");
  const [loginError, setLoginError] = useState("");
  const [loggingIn, setLoggingIn] = useState(false);

  const [tab, setTab] = useState<Tab>("payments");
  const [data, setData] = useState<AdminData | null>(null);
  const [note, setNote] = useState("");
  const [actionId, setActionId] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [copied, setCopied] = useState("");

  const [tickets, setTickets] = useState<TicketSummary[]>([]);
  const [selectedTicket, setSelectedTicket] = useState<AdminTicketView | null>(null);
  const [ticketDraft, setTicketDraft] = useState("");
  const [ticketBusy, setTicketBusy] = useState(false);
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);

  const [accounts, setAccounts] = useState<AdminAccount[]>([]);
  const [accountQuery, setAccountQuery] = useState("");
  const [accountBusy, setAccountBusy] = useState("");

  const [content, setContent] = useState<ContentData | null>(null);
  const [announcement, setAnnouncement] = useState("");
  const [announcementEnabled, setAnnouncementEnabled] = useState(false);
  const [checkoutOpen, setCheckoutOpen] = useState(true);
  const [savingSettings, setSavingSettings] = useState(false);
  const [entryVersion, setEntryVersion] = useState("");
  const [entryTitle, setEntryTitle] = useState("");
  const [entryDate, setEntryDate] = useState("");
  const [entryBody, setEntryBody] = useState("");
  const [savingEntry, setSavingEntry] = useState(false);

  const loadPayments = useCallback(async () => {
    try {
      const response = await fetch("/api/admin/purchases", { cache: "no-store" });
      if (response.status === 401) {
        setAuthed(false);
        return;
      }
      const payload = await response.json();
      if (payload.ok) {
        setData(payload as AdminData);
        setAuthed(true);
      } else {
        setError(payload.error || "Could not load purchases.");
      }
    } catch {
      setError("Could not reach the admin API.");
    }
  }, []);

  const loadTickets = useCallback(async () => {
    try {
      const response = await fetch("/api/admin/tickets", { cache: "no-store" });
      if (response.status === 401) {
        setAuthed(false);
        return;
      }
      const payload = await response.json();
      if (payload.ok) setTickets(payload.tickets as TicketSummary[]);
    } catch {
      setError("Could not reach the ticket API.");
    }
  }, []);

  const loadAccounts = useCallback(async () => {
    try {
      const response = await fetch("/api/admin/accounts", { cache: "no-store" });
      if (response.status === 401) {
        setAuthed(false);
        return;
      }
      const payload = await response.json();
      if (payload.ok) setAccounts(payload.accounts as AdminAccount[]);
    } catch {
      setError("Could not reach the accounts API.");
    }
  }, []);

  const loadContent = useCallback(async () => {    try {
      const response = await fetch("/api/admin/content", { cache: "no-store" });
      if (response.status === 401) {
        setAuthed(false);
        return;
      }
      const payload = await response.json();
      if (payload.ok) {
        const next: ContentData = { changelog: payload.changelog, settings: payload.settings };
        setContent(next);
        setAnnouncement(next.settings.announcement || "");
        setAnnouncementEnabled(Boolean(next.settings.announcementEnabled));
        setCheckoutOpen(next.settings.checkoutOpen !== false);
      }
    } catch {
      setError("Could not reach the content API.");
    }
  }, []);

  useEffect(() => {
    void loadPayments();
  }, [loadPayments]);

  useEffect(() => {
    if (!authed) return;
    const timer = window.setInterval(() => {
      if (tab === "payments") void loadPayments();
      if (tab === "tickets") void loadTickets();
    }, 10_000);
    return () => window.clearInterval(timer);
  }, [authed, tab, loadPayments, loadTickets]);

  useEffect(() => {
    if (!authed) return;
    void loadTickets();
    void loadAccounts();
    if (tab === "content") void loadContent();
  }, [authed, tab, loadTickets, loadAccounts, loadContent]);

  const login = async (event: React.FormEvent) => {
    event.preventDefault();
    setLoggingIn(true);
    setLoginError("");
    try {
      const response = await fetch("/api/admin/login", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ password }),
      });
      const payload = await response.json();
      if (!response.ok || !payload.ok) {
        setLoginError(payload.error || "Wrong password.");
        return;
      }
      setPassword("");
      await loadPayments();
    } catch {
      setLoginError("Could not reach the admin API.");
    } finally {
      setLoggingIn(false);
    }
  };

  const logout = async () => {
    await fetch("/api/admin/login", { method: "DELETE" });
    setAuthed(false);
    setData(null);
    setTickets([]);
    setSelectedTicket(null);
    setContent(null);
  };

  const flash = (message: string) => {
    setNotice(message);
    window.setTimeout(() => setNotice(""), 2600);
  };

  const review = async (id: string, action: "approve" | "reject") => {
    setActionId(id);
    setError("");
    try {
      const response = await fetch("/api/admin/purchases", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ id, action, note }),
      });
      const payload = await response.json();
      if (!response.ok || !payload.ok) {
        setError(payload.error || "Could not update that purchase.");
        return;
      }
      setNote("");
      flash(action === "approve" ? "Purchase approved and chat opened." : "Purchase rejected.");
      await Promise.all([loadPayments(), loadTickets()]);
    } catch {
      setError("Could not reach the admin API.");
    } finally {
      setActionId("");
    }
  };

  const copy = async (value: string, key: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(key);
      window.setTimeout(() => setCopied(""), 1600);
    } catch {
      // Ignore clipboard failures.
    }
  };

  const openTicket = useCallback(async (id: string) => {
    setTab("tickets");
    setTicketBusy(true);
    setError("");
    try {
      const response = await fetch(`/api/admin/tickets/${id}`, { cache: "no-store" });
      const payload = await response.json();
      if (!response.ok || !payload.ok) {
        setError(payload.error || "Could not open that ticket.");
        return;
      }
      setSelectedTicket({ ticket: payload.ticket as PublicTicket, order: payload.order as Purchase | null });
    } catch {
      setError("Could not reach the ticket API.");
    } finally {
      setTicketBusy(false);
    }
  }, []);

  const selectedId = selectedTicket?.ticket.id;

  useEffect(() => {
    if (!authed || !selectedId) return;
    const timer = window.setInterval(async () => {
      if (document.visibilityState !== "visible") return;
      try {
        const response = await fetch(`/api/admin/tickets/${selectedId}`, { cache: "no-store" });
        if (!response.ok) return;
        const payload = await response.json();
        if (!payload.ok) return;
        setSelectedTicket((current) =>
          current && current.ticket.id === selectedId
            ? { ticket: payload.ticket as PublicTicket, order: payload.order as Purchase | null }
            : current,
        );
      } catch {
        // Keep the open chat and retry on the next tick.
      }
    }, 4000);
    return () => window.clearInterval(timer);
  }, [authed, selectedId]);

  const sendTicketMessage = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!selectedTicket || !ticketDraft.trim()) return;
    setTicketBusy(true);
    setError("");
    try {
      const response = await fetch(`/api/admin/tickets/${selectedTicket.ticket.id}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ message: ticketDraft }),
      });
      const payload = await response.json();
      if (!response.ok || !payload.ok) {
        setError(payload.error || "Could not send that message.");
        return;
      }
      setSelectedTicket({ ticket: payload.ticket as PublicTicket, order: payload.order as Purchase | null });
      setTicketDraft("");
      await loadTickets();
    } catch {
      setError("Could not reach the ticket API.");
    } finally {
      setTicketBusy(false);
    }
  };

  const setTicketStatus = async (status: "open" | "closed") => {
    if (!selectedTicket) return;
    setTicketBusy(true);
    setError("");
    try {
      const response = await fetch(`/api/admin/tickets/${selectedTicket.ticket.id}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ status }),
      });
      const payload = await response.json();
      if (!response.ok || !payload.ok) {
        setError(payload.error || "Could not update the ticket.");
        return;
      }
      setSelectedTicket({ ticket: payload.ticket as PublicTicket, order: payload.order as Purchase | null });
      await loadTickets();
      flash(status === "closed" ? "Chat closed." : "Chat reopened.");
    } catch {
      setError("Could not reach the ticket API.");
    } finally {
      setTicketBusy(false);
    }
  };

  const removeTicket = async () => {
    if (!selectedTicket || ticketBusy) return;
    const confirmed = window.confirm(
      `Delete "${selectedTicket.ticket.subject}"? They lose access to this link permanently.`,
    );
    if (!confirmed) return;

    setTicketBusy(true);
    setError("");
    try {
      const response = await fetch(`/api/admin/tickets/${selectedTicket.ticket.id}`, {
        method: "DELETE",
      });
      const payload = await response.json();
      if (!response.ok || !payload.ok) {
        setError(payload.error || "Could not delete that ticket.");
        return;
      }
      setSelectedTicket(null);
      setTicketDraft("");
      await loadTickets();
      flash("Chat deleted.");
    } catch {
      setError("Could not reach the ticket API.");
    } finally {
      setTicketBusy(false);
    }
  };

  const accountAction = async (
    slug: string,
    action: "reset" | "delete" | "grant" | "revoke",
  ) => {
    if (accountBusy) return;
    if (
      action === "delete" &&
      !window.confirm("Release this name? The member loses their key until they claim a new name.")
    ) {
      return;
    }

    setAccountBusy(`${slug}:${action}`);
    setError("");
    try {
      const response = await fetch("/api/admin/accounts", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ slug, action }),
      });
      const payload = await response.json();
      if (!response.ok || !payload.ok) {
        setError(payload.error || "Could not update that account.");
        return;
      }

      if (action === "delete") {
        setAccounts((current) => current.filter((account) => account.slug !== slug));
        flash("Name released.");
        return;
      }

      if (payload.account) {
        const updated = payload.account as AdminAccount;
        setAccounts((current) =>
          current.map((account) => (account.slug === updated.slug ? updated : account)),
        );
        if (action === "reset") flash(`New key for ${updated.name}.`);
        if (action === "grant") flash(`${updated.name} now has Yart+.`);
        if (action === "revoke") flash(`Yart+ removed from ${updated.name}.`);
      }
    } catch {
      setError("Could not reach the accounts API.");
    } finally {
      setAccountBusy("");
    }
  };

  const uploadJar = async () => {
    if (!selectedTicket || !uploadFile) return;    setUploading(true);
    setError("");
    try {
      const form = new FormData();
      form.append("file", uploadFile);
      const response = await fetch(`/api/admin/tickets/${selectedTicket.ticket.id}/files`, {
        method: "POST",
        body: form,
      });
      const payload = await response.json();
      if (!response.ok || !payload.ok) {
        setError(payload.error || "Could not upload that jar.");
        return;
      }
      setUploadFile(null);
      flash("Jar attached to the ticket.");
      await openTicket(selectedTicket.ticket.id);
      await loadTickets();
    } catch {
      setError("Could not upload that jar.");
    } finally {
      setUploading(false);
    }
  };

  const saveSettings = async () => {
    setSavingSettings(true);
    setError("");
    try {
      const response = await fetch("/api/admin/content", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          action: "updateSettings",
          announcement,
          announcementEnabled,
          checkoutOpen,
        }),
      });
      const payload = await response.json();
      if (!response.ok || !payload.ok) {
        setError(payload.error || "Could not save settings.");
        return;
      }
      flash("Site settings saved.");
      await loadContent();
    } catch {
      setError("Could not save settings.");
    } finally {
      setSavingSettings(false);
    }
  };

  const addEntry = async (event: React.FormEvent) => {
    event.preventDefault();
    setSavingEntry(true);
    setError("");
    try {
      const response = await fetch("/api/admin/content", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          action: "addChangelog",
          version: entryVersion,
          title: entryTitle,
          date: entryDate,
          body: entryBody,
        }),
      });
      const payload = await response.json();
      if (!response.ok || !payload.ok) {
        setError(payload.error || "Could not add that changelog entry.");
        return;
      }
      setEntryVersion("");
      setEntryTitle("");
      setEntryDate("");
      setEntryBody("");
      flash("Changelog entry published.");
      await loadContent();
    } catch {
      setError("Could not add that changelog entry.");
    } finally {
      setSavingEntry(false);
    }
  };

  const deleteEntry = async (id: string) => {
    setError("");
    try {
      const response = await fetch("/api/admin/content", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action: "deleteChangelog", id }),
      });
      const payload = await response.json();
      if (!response.ok || !payload.ok) {
        setError(payload.error || "Could not delete that entry.");
        return;
      }
      await loadContent();
      flash("Changelog entry removed.");
    } catch {
      setError("Could not delete that entry.");
    }
  };

  if (authed === null) {
    return (
      <div className="dash-loading">
        <Loader2 size={30} className="spin" />
        <span>Checking admin session…</span>
      </div>
    );
  }

  if (!authed) {
    return (
      <div className="admin-login-shell">
        <Link href="/" className="login-back">
          <ArrowLeft size={15} /> Back to site
        </Link>
        <form className="login-card glass admin-login" onSubmit={login}>
          <div className="login-mark">
            <ShieldCheck size={54} className="mint-icon" />
          </div>
          <span className="eyebrow">
            <Snowflake size={12} /> Staff only
          </span>
          <h1>Staff desk.</h1>
          <p className="login-copy">
            Verify crypto payments, open order chats, attach builds and publish site updates.
          </p>
          <label className="label" htmlFor="admin-password">
            Admin password
          </label>
          <input
            id="admin-password"
            type="password"
            className="input"
            value={password}
            onChange={(event) => {
              setPassword(event.target.value);
              setLoginError("");
            }}
            placeholder="••••••••"
            autoComplete="current-password"
            maxLength={256}
          />
          {loginError ? <p className="form-error">{loginError}</p> : null}
          <button type="submit" className="btn btn-primary btn-lg" disabled={loggingIn}>
            {loggingIn ? <Loader2 size={16} className="spin" /> : <ShieldCheck size={16} />}
            {loggingIn ? "Checking…" : "Open staff desk"}
          </button>
          <p className="card-fine">
            Sessions expire automatically. Repeated wrong passwords trigger a server-side cooldown.
          </p>
        </form>
      </div>
    );
  }

  const pending = data?.purchases.filter((purchase) => purchase.status === "pending") ?? [];
  const queued = data?.purchases.filter((purchase) => purchase.status === "queued") ?? [];
  const approved = data?.purchases.filter((purchase) => purchase.status === "approved") ?? [];
  const rejected = data?.purchases.filter((purchase) => purchase.status === "rejected") ?? [];
  const history =
    data?.purchases.filter((purchase) => ["approved", "rejected", "expired"].includes(purchase.status)) ?? [];
  const accountFilter = accountQuery.trim().toLowerCase();
  const filteredAccounts = accountFilter
    ? accounts.filter(
        (account) =>
          account.name.toLowerCase().includes(accountFilter) ||
          account.key.toLowerCase().includes(accountFilter) ||
          account.slug.includes(accountFilter) ||
          (account.minecraft ?? "").toLowerCase().includes(accountFilter),
      )
    : accounts;

  return (
    <div className="admin-shell">
      <header className="dash-nav">
        <Brand size={44} />
        <div className="dash-nav-actions">
          <Link href="/" className="btn btn-ghost btn-sm">
            <ArrowLeft size={14} /> Back to site
          </Link>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => void logout()}>
            <LogOut size={14} /> Log out
          </button>
        </div>
      </header>

      <main className="admin-main">
        <section className="admin-head">
          <div>
            <span className="eyebrow">
              <Snowflake size={12} /> Staff desk
            </span>
            <h1>Run the winter shop.</h1>
            <p>Payments, order chats, jars, announcements and the public changelog.</p>
          </div>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => {
              if (tab === "payments") void loadPayments();
              if (tab === "tickets") void loadTickets();
              if (tab === "accounts") void loadAccounts();
              if (tab === "content") void loadContent();
            }}
          >
            <RefreshCw size={14} /> Refresh
          </button>
        </section>

        <nav className="admin-tabs" aria-label="Staff sections">
          <button
            type="button"
            className={tab === "payments" ? "is-active" : ""}
            onClick={() => setTab("payments")}
          >
            <BadgeCheck size={15} /> Payments
            {pending.length + queued.length ? <em>{pending.length + queued.length}</em> : null}
          </button>
          <button
            type="button"
            className={tab === "tickets" ? "is-active" : ""}
            onClick={() => setTab("tickets")}
          >
            <MessageSquare size={15} /> Chats
            {tickets.filter((ticket) => ticket.status === "open").length ? (
              <em>{tickets.filter((ticket) => ticket.status === "open").length}</em>
            ) : null}
          </button>
          <button
            type="button"
            className={tab === "accounts" ? "is-active" : ""}
            onClick={() => setTab("accounts")}
          >
            <Users size={15} /> Accounts
            {accounts.length ? <em>{accounts.length}</em> : null}
          </button>
          <button
            type="button"
            className={tab === "content" ? "is-active" : ""}
            onClick={() => setTab("content")}
          >
            <Megaphone size={15} /> Site content
          </button>
        </nav>

        {data?.mode !== "redis" ? (
          <div className="admin-warning">
            <AlertTriangle size={16} />
            <span>
              {data?.mode === "memory"
                ? "In-memory storage is active. Configure Upstash Redis / Vercel KV so purchases, tickets and content survive serverless invocations."
                : "Local file storage is active. Use Upstash Redis / Vercel KV on Vercel."}
            </span>
          </div>
        ) : null}

        {error ? <div className="admin-warning is-error">{error}</div> : null}
        {notice ? <div className="admin-warning is-success">{notice}</div> : null}

        {tab === "payments" ? (
          <>
            <div className="admin-stats">
              <div className="admin-stat">
                <span>Pending</span>
                <strong>{pending.length}</strong>
                <i className="stat-dot gold" />
              </div>
              <div className="admin-stat">
                <span>In queue</span>
                <strong>{queued.length}</strong>
                <i className="stat-dot ice" />
              </div>
              <div className="admin-stat">
                <span>Approved</span>
                <strong>{approved.length}</strong>
                <i className="stat-dot mint" />
              </div>
              <div className="admin-stat">
                <span>Rejected</span>
                <strong>{rejected.length}</strong>
                <i className="stat-dot red" />
              </div>
            </div>

            <div className="admin-grid">
              <section className="dash-card admin-active">
                <div className="card-heading">
                  <div>
                    <span className="eyebrow">Active slot</span>
                    <h2>Currently verifying</h2>
                  </div>
                  <span className={`slot-pill ${data?.activePurchase ? "is-busy" : "is-open"}`}>
                    <i />
                    {data?.activePurchase ? "Locked" : "Open"}
                  </span>
                </div>

                {data?.activePurchase ? (
                  <>
                    <div className="admin-purchase">
                      <div className="admin-purchase-top">
                        <span className="coin-chip">{data.activePurchase.coin.toUpperCase()}</span>
                        <span className="badge badge-gold">
                          <Clock3 size={12} /> {minutesLeft(data.activePurchase.expiresAt)} min left
                        </span>
                      </div>
                      <div className="admin-txid">
                        <code className="mono">{data.activePurchase.txid}</code>
                        <button
                          type="button"
                          className="icon-btn"
                          onClick={() => void copy(data.activePurchase!.txid, data.activePurchase!.id)}
                          aria-label="Copy transaction ID"
                        >
                          {copied === data.activePurchase.id ? <CheckCircle2 size={15} /> : <Copy size={15} />}
                        </button>
                      </div>
                      <div className="admin-purchase-meta">
                        <span>Submitted {timeAgo(data.activePurchase.createdAt)}</span>
                        {data.activePurchase.contact ? (
                          <span>Contact: {data.activePurchase.contact}</span>
                        ) : null}
                        {explorerUrl(data.activePurchase.coin, data.activePurchase.txid) ? (
                          <a
                            href={explorerUrl(data.activePurchase.coin, data.activePurchase.txid)!}
                            target="_blank"
                            rel="noreferrer"
                          >
                            Open explorer <ExternalLink size={12} />
                          </a>
                        ) : null}
                      </div>
                      {data.activePurchase.note ? (
                        <p className="admin-reason">
                          <AlertTriangle size={13} /> {data.activePurchase.note}
                        </p>
                      ) : null}
                    </div>
                    <label className="label" htmlFor="admin-note">
                      Note (optional, shown to the buyer)
                    </label>
                    <input
                      id="admin-note"
                      className="input"
                      value={note}
                      onChange={(event) => setNote(event.target.value)}
                      placeholder="Wrong network, txid not found, amount mismatch…"
                      maxLength={200}
                    />
                    <div className="admin-actions">
                      <button
                        type="button"
                        className="btn btn-primary"
                        disabled={actionId === data.activePurchase.id}
                        onClick={() => void review(data.activePurchase!.id, "approve")}
                      >
                        {actionId === data.activePurchase.id ? (
                          <Loader2 size={16} className="spin" />
                        ) : (
                          <BadgeCheck size={16} />
                        )}
                        Approve · issue key + ticket
                      </button>
                      <button
                        type="button"
                        className="btn btn-danger"
                        disabled={actionId === data.activePurchase.id}
                        onClick={() => void review(data.activePurchase!.id, "reject")}
                      >
                        <XCircle size={16} /> Reject
                      </button>
                    </div>
                  </>
                ) : (
                  <div className="admin-empty">
                    <Snowflake size={28} />
                    <strong>The verification slot is open.</strong>
                    <p>The next submitted payment will take it automatically.</p>
                  </div>
                )}
              </section>

              <section className="dash-card">
                <div className="card-heading">
                  <div>
                    <span className="eyebrow">Waiting room</span>
                    <h2>{queued.length} in line</h2>
                  </div>
                  <Clock3 size={20} className="card-heading-icon" />
                </div>
                {queued.length ? (
                  <div className="admin-queue">
                    {queued.map((purchase, index) => (
                      <div className="admin-queue-item" key={purchase.id}>
                        <span className="queue-position">#{index + 1}</span>
                        <div>
                          <strong>{purchase.coin.toUpperCase()}</strong>
                          <code className="mono">{shortTxid(purchase.txid)}</code>
                          <span>
                            {purchase.contact || "No contact"} · {timeAgo(purchase.createdAt)}
                          </span>
                          {purchase.note ? (
                            <span className="admin-queue-reason">{purchase.note}</span>
                          ) : null}
                        </div>
                        <button
                          type="button"
                          className="icon-btn danger"
                          onClick={() => void review(purchase.id, "reject")}
                          aria-label="Reject queued purchase"
                        >
                          <XCircle size={15} />
                        </button>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="admin-muted">Nobody is waiting. The slot is clear.</p>
                )}
              </section>
            </div>

            <section className="dash-card admin-history">
              <div className="card-heading">
                <div>
                  <span className="eyebrow">History</span>
                  <h2>Past purchases</h2>
                </div>
                <span className="admin-muted">Auto-refreshes every 10s</span>
              </div>
              {history.length ? (
                <div className="admin-table-wrap">
                  <table className="admin-table">
                    <thead>
                      <tr>
                        <th>Status</th>
                        <th>Network</th>
                        <th>Transaction</th>
                        <th>Contact</th>
                        <th>When</th>
                        <th>Yart+ key / note</th>
                        <th>Ticket</th>
                      </tr>
                    </thead>
                    <tbody>
                      {history.map((purchase) => (
                        <tr key={purchase.id}>
                          <td>
                            <span className={`status-badge ${purchase.status}`}>{purchase.status}</span>
                          </td>
                          <td>{purchase.coin.toUpperCase()}</td>
                          <td>
                            <a
                              href={explorerUrl(purchase.coin, purchase.txid) ?? "#"}
                              target="_blank"
                              rel="noreferrer"
                              className="mono table-link"
                            >
                              {shortTxid(purchase.txid, 8, 6)}
                            </a>
                          </td>
                          <td>{purchase.contact || "—"}</td>
                          <td>{new Date(purchase.createdAt).toLocaleString()}</td>
                          <td>
                            {purchase.plusKey ? (
                              <span className="mono">{purchase.plusKey}</span>
                            ) : (
                              purchase.note || "—"
                            )}
                          </td>
                          <td>
                            {purchase.ticketId ? (
                              <button
                                type="button"
                                className="btn btn-ghost btn-sm"
                                onClick={() => void openTicket(purchase.ticketId!)}
                              >
                                <MessageSquare size={13} /> Open
                              </button>
                            ) : (
                              <span className="admin-muted">—</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="admin-muted">No completed purchases yet.</p>
              )}
            </section>
          </>
        ) : null}

        {tab === "tickets" ? (
          <div className="admin-ticket-grid">
            <section className="dash-card admin-ticket-list">
              <div className="card-heading">
                <div>
                  <span className="eyebrow">Inbox</span>
                  <h2>
                    {tickets.length} {tickets.length === 1 ? "chat" : "chats"}
                  </h2>
                </div>
                <MessageSquare size={20} className="card-heading-icon" />
              </div>
              {tickets.length ? (
                <div className="ticket-list">
                  {tickets.map((ticket) => (
                    <button
                      key={ticket.id}
                      type="button"
                      className={`ticket-list-item ${selectedTicket?.ticket.id === ticket.id ? "is-active" : ""}`}
                      onClick={() => void openTicket(ticket.id)}
                    >
                      <span className={`ticket-dot ${ticket.status}`} />
                      <span className="ticket-list-copy">
                        <strong>{ticket.subject}</strong>
                        <span>{ticket.lastMessage || "No messages yet."}</span>
                        <em>
                          {ticket.order?.coin.toUpperCase() ?? ticket.memberName ?? "Support"} ·{" "}
                          {timeAgo(ticket.updatedAt)} · {ticket.messageCount} msg
                        </em>
                      </span>
                      {ticket.files.length ? <span className="ticket-file-count">{ticket.files.length}</span> : null}
                    </button>
                  ))}
                </div>
              ) : (
                <p className="admin-muted">
                  No chats yet. Approving a payment opens an order chat, and members can start a
                  support chat from the dashboard or the support page.
                </p>
              )}
            </section>

            <section className="dash-card admin-ticket-view">
              {selectedTicket ? (
                <>
                  <div className="card-heading">
                    <div>
                      <span className="eyebrow">
                        <Snowflake size={11} /> {selectedTicket.ticket.status === "open" ? "Open chat" : "Closed chat"}
                      </span>
                      <h2>{selectedTicket.ticket.subject}</h2>
                      <span className="chat-live admin-chat-live">Live chat</span>
                    </div>
                    <div className="admin-actions-inline">
                      <button
                        type="button"
                        className="icon-btn danger"
                        disabled={ticketBusy}
                        onClick={() => void removeTicket()}
                        aria-label="Delete chat"
                        title="Delete chat"
                      >
                        <Trash2 size={15} />
                      </button>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        disabled={ticketBusy}
                        onClick={() =>
                          void setTicketStatus(selectedTicket.ticket.status === "open" ? "closed" : "open")
                        }
                      >
                        {selectedTicket.ticket.status === "open" ? "Close chat" : "Reopen chat"}
                      </button>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        onClick={() => void openTicket(selectedTicket.ticket.id)}
                      >
                        <RefreshCw size={13} />
                      </button>
                    </div>
                  </div>

                  {selectedTicket.order ? (
                    <div className="ticket-admin-order">
                      <span className="coin-chip">{selectedTicket.order.coin.toUpperCase()}</span>
                      {selectedTicket.order.plusKey ? (
                        <span className="mono">{selectedTicket.order.plusKey}</span>
                      ) : null}
                      {selectedTicket.order.contact ? <span>{selectedTicket.order.contact}</span> : null}
                      <a
                        href={
                          explorerUrl(selectedTicket.order.coin, selectedTicket.order.txid) ?? "#"
                        }
                        target="_blank"
                        rel="noreferrer"
                      >
                        Explorer <ExternalLink size={11} />
                      </a>
                    </div>
                  ) : null}

                  {!selectedTicket.order && selectedTicket.ticket.memberName ? (
                    <div className="ticket-admin-order">
                      <span className="coin-chip">Support</span>
                      <span>{selectedTicket.ticket.memberName}</span>
                      {selectedTicket.ticket.contact ? (
                        <span>{selectedTicket.ticket.contact}</span>
                      ) : null}
                    </div>
                  ) : null}

                  <TicketChat
                    messages={selectedTicket.ticket.messages}
                    viewer="admin"
                    memberName={selectedTicket.ticket.memberName || "Yart+ buyer"}
                    className="admin-chat"
                    emptyText="No messages yet."
                  />

                  {selectedTicket.ticket.files.length ? (
                    <div className="ticket-files">
                      <span className="label">Attached builds</span>
                      {selectedTicket.ticket.files.map((file) => (
                        <a
                          className="ticket-file"
                          key={file.id}
                          href={`/api/admin/tickets/${selectedTicket.ticket.id}/files/${file.id}`}
                        >
                          <span className="ticket-file-icon">
                            <Download size={15} />
                          </span>
                          <span>
                            <strong>{file.name}</strong>
                            <em>{fileKb(file.size)} · {new Date(file.createdAt).toLocaleDateString()}</em>
                          </span>
                          <ArrowLeft size={14} className="rotate-180" />
                        </a>
                      ))}
                    </div>
                  ) : null}

                  <form className="chat-composer" onSubmit={sendTicketMessage}>
                    <textarea
                      id="admin-ticket-message"
                      className="input chat-input"
                      value={ticketDraft}
                      onChange={(event) => setTicketDraft(event.target.value)}
                      onKeyDown={(event) => {
                        if (
                          event.key === "Enter" &&
                          !event.shiftKey &&
                          !event.nativeEvent.isComposing
                        ) {
                          event.preventDefault();
                          event.currentTarget.form?.requestSubmit();
                        }
                      }}
                      placeholder="Message the member…"
                      maxLength={4000}
                      rows={1}
                      disabled={ticketBusy}
                      aria-label="Reply to member"
                    />
                    <button
                      type="submit"
                      className="chat-send"
                      aria-label="Send"
                      disabled={ticketBusy || !ticketDraft.trim()}
                    >
                      {ticketBusy ? <Loader2 size={17} className="spin" /> : <Send size={17} />}
                    </button>
                  </form>
                  <p className="chat-composer-note">
                    Enter to send · Shift+Enter for a new line. The member sees this live.
                  </p>

                  <div className="ticket-upload">
                    <div>
                      <span className="label">Attach a .jar build</span>
                      <p className="admin-muted">
                        Max 25 MB. The member can download it from their ticket page.
                      </p>
                    </div>
                    <input
                      type="file"
                      accept=".jar,application/java-archive"
                      onChange={(event) => setUploadFile(event.target.files?.[0] ?? null)}
                      className="ticket-file-input"
                    />
                    <button
                      type="button"
                      className="btn btn-gold btn-sm"
                      disabled={!uploadFile || uploading}
                      onClick={() => void uploadJar()}
                    >
                      {uploading ? <Loader2 size={14} className="spin" /> : <FileUp size={14} />}
                      {uploading ? "Uploading…" : "Upload jar"}
                    </button>
                  </div>
                </>
              ) : (
                <div className="admin-empty">
                  <MessageSquare size={28} />
                  <strong>Pick a chat.</strong>
                  <p>Select an order or support chat from the inbox to reply and attach builds.</p>
                </div>
              )}
            </section>
          </div>
        ) : null}

        {tab === "accounts" ? (
          <section className="dash-card admin-accounts">
            <div className="card-heading">
              <div>
                <span className="eyebrow">Members</span>
                <h2>
                  {accounts.length} claimed {accounts.length === 1 ? "name" : "names"}
                </h2>
              </div>
              <input
                className="input admin-account-search"
                value={accountQuery}
                onChange={(event) => setAccountQuery(event.target.value)}
                placeholder="Search name, MC name or key"
                aria-label="Search accounts"
              />
            </div>

            {filteredAccounts.length ? (
              <div className="admin-account-list">
                {filteredAccounts.map((account) => (
                  <div className="admin-account-row" key={account.slug}>
                    <div className="admin-account-name">
                      <strong>
                        {account.name}
                        {account.plusKey ? (
                          <span className="admin-plus-chip">
                            <Sparkles size={10} /> Yart+
                          </span>
                        ) : null}
                      </strong>
                      <em>
                        MC {account.minecraft || "not linked"} · Joined{" "}
                        {new Date(account.createdAt).toLocaleDateString()}
                      </em>
                    </div>
                    <code className="mono admin-account-key">{account.key}</code>
                    <div className="admin-account-actions">
                      <button
                        type="button"
                        className="icon-btn"
                        onClick={() => void copy(account.key, account.slug)}
                        aria-label={`Copy key for ${account.name}`}
                      >
                        {copied === account.slug ? <CheckCircle2 size={15} /> : <Copy size={15} />}
                      </button>
                      <button
                        type="button"
                        className={`btn btn-sm ${account.plusKey ? "btn-ghost" : "btn-gold"}`}
                        disabled={Boolean(accountBusy)}
                        onClick={() =>
                          void accountAction(account.slug, account.plusKey ? "revoke" : "grant")
                        }
                      >
                        {accountBusy === `${account.slug}:grant` ||
                        accountBusy === `${account.slug}:revoke` ? (
                          <Loader2 size={13} className="spin" />
                        ) : (
                          <Sparkles size={13} />
                        )}
                        {account.plusKey ? "Revoke Yart+" : "Give Yart+"}
                      </button>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        disabled={Boolean(accountBusy)}
                        onClick={() => void accountAction(account.slug, "reset")}
                      >
                        {accountBusy === `${account.slug}:reset` ? (
                          <Loader2 size={13} className="spin" />
                        ) : null}
                        Reset key
                      </button>
                      <button
                        type="button"
                        className="icon-btn danger"
                        disabled={Boolean(accountBusy)}
                        onClick={() => void accountAction(account.slug, "delete")}
                        aria-label={`Release ${account.name}`}
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="admin-muted">
                {accounts.length
                  ? "No claimed name matches that search."
                  : "No names claimed yet. Members claim a name on the dashboard."}
              </p>
            )}

            <p className="admin-account-note">
              Give Yart+ unlocks the member instantly — it creates a Yart+ key that appears on
              their dashboard when they sign in, no purchase needed. Revoke removes that grant.
              Reset generates a new numeric key; Release frees the name and removes their access.
            </p>
          </section>
        ) : null}

        {tab === "content" ? (
          <div className="admin-content-grid">
            <section className="dash-card">
              <div className="card-heading">
                <div>
                  <span className="eyebrow">Announcements</span>
                  <h2>Site banner &amp; checkout</h2>
                </div>
                <Megaphone size={20} className="card-heading-icon" />
              </div>

              <label className="label" htmlFor="announcement">
                Announcement text
              </label>
              <textarea
                id="announcement"
                className="input ticket-textarea"
                value={announcement}
                onChange={(event) => setAnnouncement(event.target.value)}
                placeholder="Snow event starts Friday. Yart+ keys are moving fast."
                rows={3}
                maxLength={240}
              />
              <label className="admin-check">
                <input
                  type="checkbox"
                  checked={announcementEnabled}
                  onChange={(event) => setAnnouncementEnabled(event.target.checked)}
                />
                <span>
                  <strong>Show the announcement</strong>
                  <em>Appears as a dismissible banner on every public page.</em>
                </span>
              </label>
              <label className="admin-check">
                <input
                  type="checkbox"
                  checked={checkoutOpen}
                  onChange={(event) => setCheckoutOpen(event.target.checked)}
                />
                <span>
                  <strong>Yart+ checkout is open</strong>
                  <em>Turn off to pause new crypto orders without breaking the queue.</em>
                </span>
              </label>
              <button
                type="button"
                className="btn btn-primary"
                disabled={savingSettings}
                onClick={() => void saveSettings()}
              >
                {savingSettings ? <Loader2 size={15} className="spin" /> : <CheckCircle2 size={15} />}
                Save settings
              </button>
            </section>

            <section className="dash-card">
              <div className="card-heading">
                <div>
                  <span className="eyebrow">Changelog</span>
                  <h2>Publish an update</h2>
                </div>
                <BookOpen size={20} className="card-heading-icon" />
              </div>

              <form className="admin-entry-form" onSubmit={addEntry}>
                <div className="admin-entry-row">
                  <div>
                    <label className="label" htmlFor="entry-version">
                      Version
                    </label>
                    <input
                      id="entry-version"
                      className="input"
                      value={entryVersion}
                      onChange={(event) => setEntryVersion(event.target.value)}
                      placeholder="v0.2.0"
                      maxLength={24}
                    />
                  </div>
                  <div>
                    <label className="label" htmlFor="entry-date">
                      Date label
                    </label>
                    <input
                      id="entry-date"
                      className="input"
                      value={entryDate}
                      onChange={(event) => setEntryDate(event.target.value)}
                      placeholder="Dec 2026"
                      maxLength={40}
                    />
                  </div>
                </div>
                <label className="label" htmlFor="entry-title">
                  Title
                </label>
                <input
                  id="entry-title"
                  className="input"
                  value={entryTitle}
                  onChange={(event) => setEntryTitle(event.target.value)}
                  placeholder="Frostbite update"
                  maxLength={80}
                />
                <label className="label" htmlFor="entry-body">
                  What changed
                </label>
                <textarea
                  id="entry-body"
                  className="input ticket-textarea"
                  value={entryBody}
                  onChange={(event) => setEntryBody(event.target.value)}
                  placeholder="New modules, fixes, performance work…"
                  rows={3}
                  maxLength={800}
                />
                <button type="submit" className="btn btn-gold" disabled={savingEntry}>
                  {savingEntry ? <Loader2 size={15} className="spin" /> : <Sparkles size={15} />}
                  Publish entry
                </button>
              </form>

              <div className="admin-entry-list">
                {content?.changelog.map((entry) => (
                  <div className="admin-entry" key={entry.id}>
                    <span className="update-version">{entry.version}</span>
                    <div>
                      <strong>{entry.title}</strong>
                      <p>{entry.body}</p>
                      <em>{entry.date}</em>
                    </div>
                    <button
                      type="button"
                      className="icon-btn danger"
                      onClick={() => void deleteEntry(entry.id)}
                      aria-label={`Delete ${entry.title}`}
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                ))}
              </div>
            </section>
          </div>
        ) : null}

        <p className="admin-foot">
          <Snowflake size={13} /> {site.name} staff desk · {data?.purchases.length ?? 0} purchases ·{" "}
          {tickets.length} {tickets.length === 1 ? "chat" : "chats"} · storage: {data?.mode}
        </p>
      </main>
    </div>
  );
}

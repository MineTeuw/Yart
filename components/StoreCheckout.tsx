"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { QRCodeSVG } from "qrcode.react";
import {
  AlertTriangle,
  ArrowRight,
  Check,
  CheckCircle2,
  Clock3,
  Copy,
  ExternalLink,
  Loader2,
  MessageCircle,
  Send,
  Snowflake,
  Timer,
  XCircle,
} from "lucide-react";
import { checkoutDemo, coins, site } from "@/lib/config";
import type { PublicPurchase } from "@/lib/types";
import { validateTxid } from "@/lib/txid";

type Overview = { active: boolean; queueLength: number };

export default function StoreCheckout() {
  const [selectedId, setSelectedId] = useState(
    () => coins.find((coin) => coin.address.trim())?.id ?? coins[0].id,
  );
  const [txid, setTxid] = useState("");
  const [contact, setContact] = useState("");
  const [purchase, setPurchase] = useState<PublicPurchase | null>(null);
  const [accessToken, setAccessToken] = useState("");
  const [position, setPosition] = useState(0);
  const [overview, setOverview] = useState<Overview>({ active: false, queueLength: 0 });
  const [checkoutOpen, setCheckoutOpen] = useState(true);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [copied, setCopied] = useState(false);

  const selected = coins.find((coin) => coin.id === selectedId) ?? coins[0];
  const hasAddress = selected.address.trim().length > 0;

  const loadOverview = useCallback(async () => {
    try {
      const response = await fetch("/api/purchase", { cache: "no-store" });
      const data = await response.json();
      if (data.ok) {
        setOverview({ active: Boolean(data.active), queueLength: Number(data.queueLength) || 0 });
        if (typeof data.open === "boolean") setCheckoutOpen(data.open);
      }
    } catch {
      // Keep the last known state; checkout still works.
    }
  }, []);

  const refreshStatus = useCallback(async (id: string, token: string) => {
    if (!token) return;
    try {
      const response = await fetch(
        `/api/purchase/status?id=${encodeURIComponent(id)}&token=${encodeURIComponent(token)}`,
        { cache: "no-store" },
      );
      const data = await response.json();
      if (!response.ok || !data.ok) {
        if (response.status === 404) {
          localStorage.removeItem("yart_purchase_id");
          localStorage.removeItem("yart_purchase_token");
          setPurchase(null);
          setAccessToken("");
        }
        return;
      }
      setPurchase(data.purchase as PublicPurchase);
      setPosition(Number(data.position) || 0);
      if (data.purchase.status === "approved" && data.purchase.plusKey) {
        localStorage.setItem("yart_plus_key", data.purchase.plusKey);
      }
    } catch {
      // Poll again on the next tick.
    }
  }, []);

  useEffect(() => {
    const saved = localStorage.getItem("yart_purchase_id");
    const savedToken = localStorage.getItem("yart_purchase_token");
    if (saved && savedToken) {
      setAccessToken(savedToken);
      void refreshStatus(saved, savedToken);
    } else if (saved && !savedToken) {
      // Purchases created before access tokens existed cannot be re-opened.
      localStorage.removeItem("yart_purchase_id");
    }
    void loadOverview();
  }, [loadOverview, refreshStatus]);

  useEffect(() => {
    if (!purchase || !accessToken || (purchase.status !== "pending" && purchase.status !== "queued")) return;
    const id = purchase.id;
    const timer = window.setInterval(() => void refreshStatus(id, accessToken), 5000);
    return () => window.clearInterval(timer);
  }, [purchase, accessToken, refreshStatus]);

  useEffect(() => {
    const timer = window.setInterval(() => void loadOverview(), 15_000);
    return () => window.clearInterval(timer);
  }, [loadOverview]);

  const copyAddress = async () => {
    if (!hasAddress) return;
    try {
      await navigator.clipboard.writeText(selected.address);
    } catch {
      const textarea = document.createElement("textarea");
      textarea.value = selected.address;
      textarea.style.position = "fixed";
      textarea.style.opacity = "0";
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand("copy");
      textarea.remove();
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError("");

    if (!hasAddress) {
      setError("This payment network is not open yet.");
      return;
    }
    const validation = validateTxid(selected.id, txid);
    if (validation) {
      setError(validation);
      return;
    }

    setSubmitting(true);
    try {
      const response = await fetch("/api/purchase", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ coin: selected.id, txid, contact }),
      });
      const data = await response.json();
      if (!response.ok || !data.ok) {
        setError(data.error || "Could not submit that payment. Please try again.");
        return;
      }
      const next = data.purchase as PublicPurchase;
      setPurchase(next);
      setPosition(Number(data.position) || 0);
      if (typeof data.accessToken === "string" && data.accessToken) {
        setAccessToken(data.accessToken);
        localStorage.setItem("yart_purchase_token", data.accessToken);
      }
      localStorage.setItem("yart_purchase_id", next.id);
      setTxid("");
      setContact("");
      void loadOverview();
    } catch {
      setError("The checkout could not be reached. Check your connection and try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const reset = () => {
    localStorage.removeItem("yart_purchase_id");
    localStorage.removeItem("yart_purchase_token");
    setPurchase(null);
    setAccessToken("");
    setPosition(0);
    setError("");
    setTxid("");
    void loadOverview();
  };

  const copyPlus = async () => {
    if (!purchase?.plusKey) return;
    try {
      await navigator.clipboard.writeText(purchase.plusKey);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failures; the key is visible on screen.
    }
  };

  const busy = purchase && (purchase.status === "pending" || purchase.status === "queued");
  const approved = purchase?.status === "approved";
  const rejected = purchase?.status === "rejected";
  const expired = purchase?.status === "expired";

  return (
    <div className="checkout-card glass">
      <div className="checkout-head">
        <div>
          <span className="eyebrow">
            <Snowflake size={12} /> Crypto checkout
          </span>
          <h3>Yart+ · ${site.priceUsd} USD</h3>
        </div>
        <span className={`slot-pill ${overview.active ? "is-busy" : "is-open"}`}>
          <i />
          {overview.active ? "Verifying another payment" : "Verification slot open"}
        </span>
      </div>

      {checkoutDemo ? (
        <div className="demo-banner">
          <AlertTriangle size={16} />
          <span>
            Preview mode. These are placeholder addresses and the transaction IDs are not live.
            Do not send funds.
          </span>
        </div>
      ) : null}

      {busy ? (
        <div className="status-panel">
          <div className={`status-icon ${purchase.status}`}>
            {purchase.status === "pending" ? <Timer size={22} /> : <Clock3 size={22} />}
          </div>
          <h4>
            {purchase.status === "pending"
              ? "Payment received. Verifying now."
              : `You're #${position || 1} in line.`}
          </h4>
          <p>
            {purchase.status === "pending"
              ? "You have the verification slot. The team is checking your transaction. Keep this page open — your Yart+ key appears here as soon as it is approved."
              : "One payment is verified at a time. Keep this tab open and we will move you forward automatically when the slot opens. Your transaction ID is already saved."}
          </p>
          <div className="status-timeline">
            <div className="status-step is-done">
              <span><Check size={12} /></span>
              Submitted
            </div>
            <div className={`status-step ${purchase.status === "pending" ? "is-active" : ""}`}>
              <span>{purchase.status === "pending" ? <Loader2 size={12} className="spin" /> : "2"}</span>
              Verifying
            </div>
            <div className="status-step">
              <span>3</span>
              Approved
            </div>
          </div>
          <div className="status-meta">
            <span>
              <Clock3 size={13} />{" "}
              {purchase.status === "pending"
                ? `${Math.max(0, Math.ceil((purchase.expiresAt - Date.now()) / 60_000))} min verification window`
                : `${overview.queueLength} waiting · one at a time`}
            </span>
            <span className="mono">{purchase.txid.slice(0, 10)}…{purchase.txid.slice(-6)}</span>
          </div>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => void refreshStatus(purchase.id, accessToken)}
          >
            <Loader2 size={14} /> Refresh status
          </button>
        </div>
      ) : null}

      {approved ? (
        <div className="status-panel status-approved">
          <div className="status-icon approved">
            <CheckCircle2 size={24} />
          </div>
          <h4>Payment approved. Welcome to Yart+.</h4>
          <p>Your one-time Yart+ key is below. It is already saved in this browser.</p>
          <div className="plus-key-box">
            <span className="mono">{purchase.plusKey}</span>
            <button type="button" className="icon-btn" onClick={() => void copyPlus()} aria-label="Copy Yart+ key">
              {copied ? <Check size={15} /> : <Copy size={15} />}
            </button>
          </div>
          <div className="status-actions">
            <Link href="/dashboard" className="btn btn-primary">
              Open dashboard <ArrowRight size={15} />
            </Link>
            {purchase.ticketToken ? (
              <Link href={`/ticket/${purchase.ticketToken}`} className="btn btn-gold">
                <MessageCircle size={15} /> Open order ticket
              </Link>
            ) : null}
            <button type="button" className="btn btn-ghost btn-sm" onClick={reset}>
              Start another purchase
            </button>
          </div>
        </div>
      ) : null}

      {rejected ? (
        <div className="status-panel status-rejected">
          <div className="status-icon rejected">
            <XCircle size={24} />
          </div>
          <h4>That payment could not be verified.</h4>
          <p>
            {purchase.note
              ? purchase.note
              : purchase.txid
                ? "Double-check the transaction ID and network, then try again."
                : "Please contact support in the Discord."}
          </p>
          <div className="status-actions">
            <button type="button" className="btn btn-primary" onClick={reset}>
              Try again
            </button>
            <a href={site.discord} target="_blank" rel="noreferrer" className="btn btn-discord">
              <MessageCircle size={15} /> Discord support
            </a>
          </div>
        </div>
      ) : null}

      {expired ? (
        <div className="status-panel status-rejected">
          <div className="status-icon rejected">
            <Clock3 size={24} />
          </div>
          <h4>The verification window expired.</h4>
          <p>Your payment was not confirmed in time. Submit the transaction ID again or open a ticket in the Discord.</p>
          <div className="status-actions">
            <button type="button" className="btn btn-primary" onClick={reset}>
              Submit again
            </button>
            <a href={site.discord} target="_blank" rel="noreferrer" className="btn btn-discord">
              <MessageCircle size={15} /> Get help
            </a>
          </div>
        </div>
      ) : null}

      {!checkoutOpen ? (
        <div className="status-panel status-rejected">
          <div className="status-icon rejected">
            <Snowflake size={24} />
          </div>
          <h4>Checkout is paused right now.</h4>
          <p>
            New Yart+ orders are temporarily closed while the team works through the queue. Join
            the Discord to know the moment it reopens.
          </p>
          <div className="status-actions">
            <a href={site.discord} target="_blank" rel="noreferrer" className="btn btn-discord">
              <MessageCircle size={15} /> Discord updates
            </a>
          </div>
        </div>
      ) : null}

      {!purchase || rejected || expired ? (
        checkoutOpen ? (
          <>
          <div className="checkout-section">
            <div className="checkout-label-row">
              <span className="label">1. Pick a network</span>
              {overview.queueLength > 0 ? (
                <span className="queue-note">{overview.queueLength} waiting</span>
              ) : null}
            </div>
            <div className="coin-grid">
              {coins.map((coin) => {
                const configured = coin.address.trim().length > 0;
                return (
                  <button
                    key={coin.id}
                    type="button"
                    className={`coin-btn ${coin.id === selected.id ? "is-active" : ""} ${!configured ? "is-soon" : ""}`}
                    onClick={() => setSelectedId(coin.id)}
                    aria-pressed={coin.id === selected.id}
                  >
                    <span className="coin-glyph" style={{ color: coin.accent }}>
                      {coin.glyph}
                    </span>
                    <span className="coin-name">{coin.symbol}</span>
                    {!configured ? <span className="coin-soon">Soon</span> : null}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="checkout-section">
            <span className="label">2. Send ${site.priceUsd} USD worth of {selected.name}</span>
            {hasAddress ? (
              <div className="pay-box">
                <div className="qr-wrap">
                  <QRCodeSVG value={selected.address} size={132} bgColor="#ffffff" fgColor="#0a0d18" marginSize={1} />
                </div>
                <div className="pay-details">
                  <span className="pay-network">
                    {selected.name} · {selected.network}
                  </span>
                  <code className="pay-address">{selected.address}</code>
                  <div className="pay-actions">
                    <button type="button" className="btn btn-ghost btn-sm" onClick={() => void copyAddress()}>
                      {copied ? <Check size={14} /> : <Copy size={14} />}
                      {copied ? "Copied" : "Copy address"}
                    </button>
                    <span className="pay-warning">Send the equivalent of ${site.priceUsd} USD. Network fees are extra.</span>
                  </div>
                </div>
              </div>
            ) : (
              <div className="pay-empty">
                <div className="pay-empty-icon">
                  <Snowflake size={22} />
                </div>
                <div>
                  <strong>{selected.name} address is being finalized.</strong>
                  <p>
                    Checkout for this network opens soon. Join the Discord to get the launch
                    announcement and your Yart+ key.
                  </p>
                </div>
                <a href={site.discord} target="_blank" rel="noreferrer" className="btn btn-discord btn-sm">
                  <MessageCircle size={14} /> Join Discord
                </a>
              </div>
            )}
          </div>

          <form className="checkout-section" onSubmit={submit}>
            <span className="label">3. Paste your transaction ID</span>
            <input
              className="input mono"
              value={txid}
              onChange={(event) => setTxid(event.target.value.trim())}
              placeholder={hasAddress ? "Paste the txid after sending" : "Checkout opens soon"}
              disabled={!hasAddress || submitting}
              spellCheck={false}
              autoComplete="off"
              aria-label="Transaction ID"
            />
            <input
              className="input"
              value={contact}
              onChange={(event) => setContact(event.target.value)}
              placeholder="Discord username (optional, so we can reach you)"
              maxLength={80}
              disabled={!hasAddress || submitting}
              aria-label="Discord username"
            />
            {error ? <p className="form-error">{error}</p> : null}
            <button
              type="submit"
              className="btn btn-gold btn-lg checkout-submit"
              disabled={!hasAddress || submitting}
            >
              {submitting ? <Loader2 size={17} className="spin" /> : <Send size={17} />}
              {submitting ? "Submitting…" : `Submit payment · $${site.priceUsd}`}
            </button>
            <p className="checkout-fine">
              <Snowflake size={12} /> Manual verification, one purchase at a time. If someone is
              ahead of you, you will wait in line and be moved forward automatically.
            </p>
          </form>
          </>
        ) : null
      ) : null}

      <div className="checkout-foot">
        <a href={site.discord} target="_blank" rel="noreferrer">
          <MessageCircle size={14} /> Need help? Open a ticket in Discord
          <ExternalLink size={12} />
        </a>
      </div>
    </div>
  );
}

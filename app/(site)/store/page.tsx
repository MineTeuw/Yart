import Link from "next/link";
import {
  ArrowLeft,
  BadgeCheck,
  Check,
  Clock3,
  Gift,
  MessageCircle,
  ShieldCheck,
  Snowflake,
  Sparkles,
  Users,
} from "lucide-react";
import StoreCheckout from "@/components/StoreCheckout";
import { site } from "@/lib/config";

export const metadata = {
  title: "Yart+ · $10 one-time upgrade",
  description:
    "Upgrade to Yart+ for $10 USD with crypto. One-time payment, priority support, priority verification and the Yart+ badge. Automatic on-chain verification.",
};

const perks = [
  "Everything in Yart Client",
  "Priority support",
  "Priority verification",
  "Yart+ profile badge",
  "One-time Yart+ key",
  "No subscription, ever",
];

const steps = [
  { icon: Gift, title: "Pick a network", text: "Bitcoin, Ethereum, Litecoin and Solana are live. Pick whichever is easiest." },
  { icon: ShieldCheck, title: "Send $10 worth", text: "Send the USD equivalent to the address shown. Fees are extra." },
  { icon: Snowflake, title: "Paste the txid", text: "Drop in the transaction ID and the site checks the blockchain for it." },
  { icon: Clock3, title: "Unlock automatically", text: "A matching payment unlocks Yart+ in seconds. Unconfirmed transactions keep retrying on their own." },
];

export default function StorePage() {
  return (
    <div className="store-shell">
      <div className="store-glow" aria-hidden="true" />
      <div className="container">
        <Link href="/" className="store-back">
          <ArrowLeft size={15} /> Back to the winter site
        </Link>

        <div className="store-head" data-reveal>
          <div>
            <span className="eyebrow">
              <Sparkles size={12} /> Yart+
            </span>
            <h1>The winter upgrade.</h1>
            <p>
              One payment. One key. Priority support, priority verification and a badge that says
              you were here before the thaw. ${site.priceUsd} USD, paid in crypto.
            </p>
          </div>
          <div className="store-head-badges">
            <span className="badge badge-gold">
              <Gift size={12} /> ${site.priceUsd} one-time
            </span>
            <span className="badge badge-ice">
              <ShieldCheck size={12} /> Automatic verification
            </span>
            <span className="badge">
              <Snowflake size={12} /> Instant unlock
            </span>
          </div>
        </div>

        <div className="store-grid">
          <div className="store-left">
            <section className="store-plan glass" data-reveal>
              <div className="store-plan-top">
                <span className="price-icon gold">
                  <Sparkles size={20} />
                </span>
                <span className="badge badge-gold">One-time</span>
              </div>
              <h2>Yart+</h2>
              <p className="store-plan-copy">
                The full Yart experience with the front-of-the-line treatment. Buy once, keep it
                forever.
              </p>
              <div className="price-line">
                <span className="price">${site.priceUsd}</span>
                <span className="price-note">USD · crypto checkout</span>
              </div>
              <ul className="perk-list">
                {perks.map((perk) => (
                  <li key={perk}>
                    <Check size={14} /> {perk}
                  </li>
                ))}
              </ul>
              <div className="store-plan-foot">
                <Snowflake size={13} /> Verified automatically on-chain. Your key appears the moment
                the payment is confirmed.
              </div>
            </section>

            <section className="store-steps glass" data-reveal style={{ "--delay": "70ms" } as React.CSSProperties}>
              <span className="eyebrow">
                <Gift size={12} /> How it works
              </span>
              <div className="store-step-list">
                {steps.map((step, index) => {
                  const Icon = step.icon;
                  return (
                    <div className="store-step" key={step.title}>
                      <span className="store-step-num">0{index + 1}</span>
                      <span className="store-step-icon">
                        <Icon size={16} />
                      </span>
                      <div>
                        <strong>{step.title}</strong>
                        <p>{step.text}</p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>

            <section className="store-fair glass" data-reveal style={{ "--delay": "120ms" } as React.CSSProperties}>
              <div className="store-fair-icon">
                <ShieldCheck size={20} />
              </div>
              <div>
                <h3>How verification works</h3>
                <p>
                  The site checks your transaction on the blockchain itself. A matching payment
                  unlocks Yart+ immediately; if the network is still confirming, the order keeps
                  retrying until it lands — no staff action and no waiting on a human.
                </p>
              </div>
            </section>

            <section className="store-guarantee glass" data-reveal style={{ "--delay": "160ms" } as React.CSSProperties}>
              <div className="store-guarantee-item">
                <BadgeCheck size={17} />
                <div>
                  <strong>Lifetime key</strong>
                  <span>Buy once, keep it.</span>
                </div>
              </div>
              <div className="store-guarantee-item">
                <Snowflake size={17} />
                <div>
                  <strong>No subscription</strong>
                  <span>No renewals, ever.</span>
                </div>
              </div>
              <div className="store-guarantee-item">
                <Users size={17} />
                <div>
                  <strong>Live support</strong>
                  <span>Real humans when you need them.</span>
                </div>
              </div>
            </section>
          </div>

          <div className="store-right" data-reveal style={{ "--delay": "60ms" } as React.CSSProperties}>
            <StoreCheckout />
            <div className="store-help">
              <MessageCircle size={16} />
              <span>Payment trouble? Your order ticket is the fastest way to reach the team.</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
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
    "Upgrade to Yart+ for $10 USD with crypto. One-time payment, priority support, priority verification and the Yart+ badge. Manual verification with a fair queue.",
};

const perks = [
  "Everything in Yart Client",
  "Priority support in Discord",
  "Priority verification",
  "Yart+ profile badge",
  "One-time Yart+ key",
  "No subscription, ever",
];

const steps = [
  { icon: Gift, title: "Pick a network", text: "Litecoin is live now. BTC, ETH and SOL unlock as they are added." },
  { icon: ShieldCheck, title: "Send $10 worth", text: "Send the USD equivalent to the address shown. Fees are extra." },
  { icon: Snowflake, title: "Paste the txid", text: "Drop in the transaction ID so the team can verify it." },
  { icon: Clock3, title: "Wait your turn", text: "One payment is verified at a time. If someone is ahead, you queue." },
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
              <ShieldCheck size={12} /> Manual verification
            </span>
            <span className="badge">
              <Users size={12} /> Fair queue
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
                <Snowflake size={13} /> One purchase is verified at a time. The next buyer waits in
                line.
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
                <h3>Why the queue?</h3>
                <p>
                  Verification is done by a human. The queue keeps every payment fair, prevents
                  double-processing and makes sure each buyer gets a valid Yart+ key in order.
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
                  <strong>Fair queue</strong>
                  <span>One payment at a time.</span>
                </div>
              </div>
            </section>
          </div>

          <div className="store-right" data-reveal style={{ "--delay": "60ms" } as React.CSSProperties}>
            <StoreCheckout />
            <div className="store-help">
              <MessageCircle size={16} />
              <span>Payment trouble? Open a ticket in the Discord.</span>
              <a href={site.discord} target="_blank" rel="noreferrer">
                Get help <ArrowRight size={13} />
              </a>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

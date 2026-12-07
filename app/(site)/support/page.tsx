import Link from "next/link";
import { ArrowLeft, LifeBuoy, Snowflake } from "lucide-react";
import SupportClient from "@/components/SupportClient";

export const metadata = {
  title: "Support chat · Yart Client",
  description:
    "Start a live support chat with Yart Client. Free members and Yart+ buyers can both get help with downloads, installs, keys or crashes.",
};

export default function SupportPage() {
  return (
    <div className="support-shell">
      <div className="support-glow" aria-hidden="true" />
      <div className="container">
        <Link href="/" className="store-back">
          <ArrowLeft size={15} /> Back to the winter site
        </Link>

        <div className="support-head" data-reveal>
          <span className="eyebrow">
            <LifeBuoy size={12} /> Support
          </span>
          <h1>Talk to a human.</h1>
          <p>
            Download trouble, a client that will not launch, a missing Yart+ key — start a chat and
            staff will answer right here. Free and Yart+ members are both welcome.
          </p>
          <div className="support-head-badges">
            <span className="badge badge-ice">
              <Snowflake size={12} /> No purchase needed
            </span>
            <span className="badge">Chat link works on any device</span>
          </div>
        </div>

        <SupportClient />
      </div>
    </div>
  );
}

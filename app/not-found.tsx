import Link from "next/link";
import { Home, KeyRound, Snowflake } from "lucide-react";
import { YartMark } from "@/components/Logo";

export default function NotFound() {
  return (
    <div className="notfound-shell">
      <div className="notfound-card glass">
        <YartMark size={92} withHat />
        <span className="eyebrow">
          <Snowflake size={12} /> 404 · lost in the snow
        </span>
        <h1>This page froze over.</h1>
        <p>The trail went cold. Head back to the fire and try another path.</p>
        <div className="notfound-actions">
          <Link href="/" className="btn btn-primary">
            <Home size={16} /> Back home
          </Link>
          <Link href="/dashboard" className="btn btn-ghost">
            <KeyRound size={16} /> Dashboard
          </Link>
        </div>
      </div>
    </div>
  );
}

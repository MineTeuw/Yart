import { after } from "next/server";
import { site } from "@/lib/config";
import { notifyStaff, safeText } from "@/lib/notify";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Small same-origin hop so we can log who downloaded what, then hand the bytes
 * to GitHub. Vercel only serves this redirect, never the 3 MB jar.
 */
export function GET(request: Request) {
  const url = new URL(request.url);
  const rawName = url.searchParams.get("u") || url.searchParams.get("as") || "";
  const member = safeText(rawName, 20);
  const build = url.searchParams.get("build") === "plus" ? "Yart+ build" : "Yart Client";

  after(() =>
    notifyStaff(member ? `${member} downloaded the ${build}.` : `Someone downloaded the ${build}.`),
  );

  return new Response(null, {
    status: 307,
    headers: {
      location: site.downloadUrl,
      "cache-control": "no-store",
    },
  });
}

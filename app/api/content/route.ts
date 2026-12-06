import { NextResponse } from "next/server";
import { getContent } from "@/lib/store";
import { getClientIp, rateLimit } from "@/lib/security";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const limit = await rateLimit("content-read", getClientIp(request), 120, 60_000);
  if (!limit.allowed) {
    return NextResponse.json(
      { ok: false, error: "Too many requests." },
      { status: 429, headers: { "retry-after": String(limit.retryAfter) } },
    );
  }

  try {
    const { changelog, settings } = await getContent();
    return NextResponse.json(
      {
        ok: true,
        changelog,
        announcement: settings.announcementEnabled ? settings.announcement : "",
        checkoutOpen: settings.checkoutOpen !== false,
      },
      { headers: { "cache-control": "public, max-age=0, s-maxage=20, stale-while-revalidate=60" } },
    );
  } catch (error) {
    console.error("content read failed", error);
    return NextResponse.json(
      { ok: false, error: "Could not load site content." },
      { status: 500 },
    );
  }
}

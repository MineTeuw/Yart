import { NextResponse } from "next/server";
import { getPurchaseStatus, toPublicPurchase } from "@/lib/store";
import { getClientIp, rateLimit } from "@/lib/security";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NO_STORE = { "cache-control": "no-store" } as const;

export async function GET(request: Request) {
  const limit = await rateLimit("purchase-status", getClientIp(request), 240, 60_000);
  if (!limit.allowed) {
    return NextResponse.json(
      { ok: false, error: "Too many status checks." },
      { status: 429, headers: { ...NO_STORE, "retry-after": String(limit.retryAfter) } },
    );
  }

  const url = new URL(request.url);
  const id = url.searchParams.get("id") || "";
  const token = url.searchParams.get("token") || "";

  if (!/^[0-9a-f-]{20,40}$/i.test(id)) {
    return NextResponse.json(
      { ok: false, error: "Invalid purchase id." },
      { status: 400, headers: NO_STORE },
    );
  }
  if (!/^[A-Za-z0-9_-]{16,128}$/.test(token)) {
    return NextResponse.json(
      { ok: false, error: "Missing purchase access token." },
      { status: 401, headers: NO_STORE },
    );
  }

  try {
    const result = await getPurchaseStatus(id, token);
    if (!result) {
      return NextResponse.json(
        { ok: false, error: "Purchase not found." },
        { status: 404, headers: NO_STORE },
      );
    }
    return NextResponse.json(
      {
        ok: true,
        purchase: toPublicPurchase(result.purchase, result.position || undefined),
        position: result.position,
      },
      { headers: NO_STORE },
    );
  } catch (error) {
    console.error("purchase status failed", error);
    return NextResponse.json(
      { ok: false, error: "Could not check that purchase right now." },
      { status: 500, headers: NO_STORE },
    );
  }
}

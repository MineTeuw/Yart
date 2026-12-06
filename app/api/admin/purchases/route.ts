import { NextResponse } from "next/server";
import { isAdmin } from "@/lib/auth";
import {
  getAdminOverview,
  reviewPurchase,
  toPublicPurchase,
} from "@/lib/store";
import {
  ApiError,
  getClientIp,
  rateLimit,
  readJson,
} from "@/lib/security";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NO_STORE = { "cache-control": "no-store" } as const;

export async function GET() {
  if (!(await isAdmin())) {
    return NextResponse.json({ ok: false, error: "Unauthorized." }, { status: 401, headers: NO_STORE });
  }
  try {
    const overview = await getAdminOverview();
    return NextResponse.json({ ok: true, ...overview }, { headers: NO_STORE });
  } catch (error) {
    console.error("admin overview failed", error);
    return NextResponse.json(
      { ok: false, error: "Could not load purchases." },
      { status: 500, headers: NO_STORE },
    );
  }
}

export async function POST(request: Request) {
  if (!(await isAdmin())) {
    return NextResponse.json({ ok: false, error: "Unauthorized." }, { status: 401, headers: NO_STORE });
  }

  const limit = await rateLimit("admin-actions", getClientIp(request), 60, 60_000);
  if (!limit.allowed) {
    return NextResponse.json(
      { ok: false, error: "Slow down for a moment." },
      { status: 429, headers: { ...NO_STORE, "retry-after": String(limit.retryAfter) } },
    );
  }

  try {
    const body = await readJson<{ id?: unknown; action?: unknown; note?: unknown }>(request, 8_000);
    const id = typeof body.id === "string" ? body.id : "";
    const action = body.action === "approve" || body.action === "reject" ? body.action : null;
    const note = typeof body.note === "string" ? body.note.slice(0, 400) : undefined;

    if (!/^[0-9a-f-]{20,40}$/i.test(id) || !action) {
      return NextResponse.json(
        { ok: false, error: "Invalid review request." },
        { status: 400, headers: NO_STORE },
      );
    }

    const purchase = await reviewPurchase(id, action, note);
    return NextResponse.json(
      { ok: true, purchase: toPublicPurchase(purchase) },
      { headers: NO_STORE },
    );
  } catch (error) {
    if (error instanceof ApiError) {
      return NextResponse.json(
        { ok: false, error: error.message },
        { status: error.status, headers: NO_STORE },
      );
    }
    const message = error instanceof Error ? error.message : "Could not update that purchase.";
    console.error("admin review failed", error);
    return NextResponse.json({ ok: false, error: message }, { status: 400, headers: NO_STORE });
  }
}

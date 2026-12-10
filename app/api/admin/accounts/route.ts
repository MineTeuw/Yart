import { NextResponse } from "next/server";
import { isAdmin } from "@/lib/auth";
import {
  deleteAccount,
  listAccounts,
  resetAccountKey,
  setAccountPlus,
} from "@/lib/store";
import {
  ApiError,
  getClientIp,
  isSameOrigin,
  rateLimit,
  readJson,
} from "@/lib/security";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NO_STORE = { "cache-control": "no-store" } as const;

async function guard() {
  if (!(await isAdmin())) {
    return NextResponse.json({ ok: false, error: "Unauthorized." }, { status: 401, headers: NO_STORE });
  }
  return null;
}

export async function GET() {
  const denied = await guard();
  if (denied) return denied;

  try {
    const accounts = await listAccounts();
    return NextResponse.json({ ok: true, accounts }, { headers: NO_STORE });
  } catch (error) {
    console.error("admin accounts failed", error);
    return NextResponse.json(
      { ok: false, error: "Could not load accounts." },
      { status: 500, headers: NO_STORE },
    );
  }
}

export async function POST(request: Request) {
  const denied = await guard();
  if (denied) return denied;

  if (!isSameOrigin(request)) {
    return NextResponse.json(
      { ok: false, error: "Cross-site request blocked." },
      { status: 403, headers: NO_STORE },
    );
  }

  const limit = await rateLimit("admin-accounts", getClientIp(request), 40, 60_000);
  if (!limit.allowed) {
    return NextResponse.json(
      { ok: false, error: "Slow down for a moment." },
      { status: 429, headers: { ...NO_STORE, "retry-after": String(limit.retryAfter) } },
    );
  }

  try {
    const body = await readJson<{ slug?: unknown; action?: unknown }>(request, 4_000);
    const slug = typeof body.slug === "string" ? body.slug.trim() : "";
    const action =
      body.action === "reset" ||
      body.action === "delete" ||
      body.action === "grant" ||
      body.action === "revoke"
        ? body.action
        : null;

    if (!slug || !action) {
      return NextResponse.json(
        { ok: false, error: "Choose an account and an action." },
        { status: 400, headers: NO_STORE },
      );
    }

    if (action === "reset") {
      const account = await resetAccountKey(slug);
      if (!account) {
        return NextResponse.json(
          { ok: false, error: "That account no longer exists." },
          { status: 404, headers: NO_STORE },
        );
      }
      return NextResponse.json({ ok: true, account }, { headers: NO_STORE });
    }

    if (action === "grant" || action === "revoke") {
      const account = await setAccountPlus(slug, action === "grant");
      if (!account) {
        return NextResponse.json(
          { ok: false, error: "That account no longer exists." },
          { status: 404, headers: NO_STORE },
        );
      }
      return NextResponse.json({ ok: true, account }, { headers: NO_STORE });
    }

    const removed = await deleteAccount(slug);
    if (!removed) {
      return NextResponse.json(
        { ok: false, error: "That account no longer exists." },
        { status: 404, headers: NO_STORE },
      );
    }
    return NextResponse.json({ ok: true }, { headers: NO_STORE });
  } catch (error) {
    if (error instanceof ApiError) {
      return NextResponse.json(
        { ok: false, error: error.message },
        { status: error.status, headers: NO_STORE },
      );
    }
    console.error("admin account action failed", error);
    return NextResponse.json(
      { ok: false, error: "Could not update that account." },
      { status: 500, headers: NO_STORE },
    );
  }
}

import { NextResponse } from "next/server";
import { createSupportTicket, loginAccount } from "@/lib/store";
import { isValidAccountName, normalizeAccountKey } from "@/lib/account";
import { ApiError, getClientIp, rateLimit, readJson } from "@/lib/security";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NO_STORE = { "cache-control": "no-store" } as const;

export async function POST(request: Request) {
  const limit = await rateLimit("support-ticket", getClientIp(request), 5, 10 * 60_000);
  if (!limit.allowed) {
    return NextResponse.json(
      { ok: false, error: "Too many tickets from this connection. Try again in a few minutes." },
      { status: 429, headers: { ...NO_STORE, "retry-after": String(limit.retryAfter) } },
    );
  }

  try {
    const body = await readJson<{
      name?: unknown;
      key?: unknown;
      subject?: unknown;
      message?: unknown;
    }>(request, 10_000);

    const name = typeof body.name === "string" ? body.name.trim() : "";
    const key = typeof body.key === "string" ? normalizeAccountKey(body.key) : "";
    const subject = typeof body.subject === "string" ? body.subject.trim().slice(0, 100) : "";
    const message = typeof body.message === "string" ? body.message.trim() : "";

    if (!isValidAccountName(name) || !key) {
      return NextResponse.json(
        { ok: false, error: "Sign in with your claimed name and numeric key first." },
        { status: 401, headers: NO_STORE },
      );
    }

    if (message.length < 5) {
      return NextResponse.json(
        { ok: false, error: "Describe what went wrong in a little more detail." },
        { status: 400, headers: NO_STORE },
      );
    }

    const account = await loginAccount(name, key);
    if (!account) {
      return NextResponse.json(
        { ok: false, error: "That name and key do not match. Sign in again first." },
        { status: 401, headers: NO_STORE },
      );
    }

    const ticket = await createSupportTicket({
      memberName: account.name,
      subject,
      message,
    });

    return NextResponse.json({ ok: true, token: ticket.token }, { headers: NO_STORE });
  } catch (error) {
    if (error instanceof ApiError) {
      return NextResponse.json(
        { ok: false, error: error.message },
        { status: error.status, headers: NO_STORE },
      );
    }
    console.error("support ticket failed", error);
    return NextResponse.json(
      { ok: false, error: "Could not open a ticket right now. Try again in a moment." },
      { status: 500, headers: NO_STORE },
    );
  }
}

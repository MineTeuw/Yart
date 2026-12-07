import { NextResponse } from "next/server";
import { createSupportTicket, loginAccount } from "@/lib/store";
import { normalizeAccountKey } from "@/lib/account";
import { ApiError, getClientIp, rateLimit, readJson } from "@/lib/security";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NO_STORE = { "cache-control": "no-store" } as const;
const NAME_PATTERN = /^[A-Za-z0-9_. -]{2,30}$/;

export async function POST(request: Request) {
  const limit = await rateLimit("support-ticket", getClientIp(request), 4, 15 * 60_000);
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
      contact?: unknown;
      subject?: unknown;
      message?: unknown;
    }>(request, 10_000);

    const name = typeof body.name === "string" ? body.name.trim() : "";
    const rawKey = typeof body.key === "string" ? body.key.trim() : "";
    const contact =
      typeof body.contact === "string"
        ? body.contact.replace(/[\u0000-\u001f\u007f]/g, "").trim().slice(0, 80)
        : "";
    const rawSubject = typeof body.subject === "string" ? body.subject.trim().slice(0, 100) : "";
    const message = typeof body.message === "string" ? body.message.trim() : "";
    const subject =
      rawSubject || message.replace(/\s+/g, " ").slice(0, 72) || "Support chat";

    if (!NAME_PATTERN.test(name)) {
      return NextResponse.json(
        { ok: false, error: "Enter a name with 2-30 letters, numbers, spaces, dots or underscores." },
        { status: 400, headers: NO_STORE },
      );
    }

    if (message.length < 5) {
      return NextResponse.json(
        { ok: false, error: "Describe what went wrong in a little more detail." },
        { status: 400, headers: NO_STORE },
      );
    }

    if (!contact && !rawKey) {
      return NextResponse.json(
        {
          ok: false,
          error: "Add a contact (email or other handle) so staff can reach you, or sign in with your name and key.",
        },
        { status: 400, headers: NO_STORE },
      );
    }

    let memberName = name;
    let verifiedKey = "";
    if (rawKey) {
      const account = await loginAccount(name, normalizeAccountKey(rawKey));
      if (!account) {
        return NextResponse.json(
          { ok: false, error: "That name and key do not match. Sign in again or add a contact." },
          { status: 401, headers: NO_STORE },
        );
      }
      memberName = account.name;
      verifiedKey = account.key;
    }

    const ticket = await createSupportTicket({
      memberName,
      subject,
      message,
      contact: contact || undefined,
    });

    return NextResponse.json(
      { ok: true, token: ticket.token, verified: Boolean(verifiedKey) },
      { headers: NO_STORE },
    );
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

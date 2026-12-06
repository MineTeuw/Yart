import { NextResponse } from "next/server";
import { getAccountByLicense, ensureTicketForPurchase, getPurchaseById } from "@/lib/store";
import { PLUS_PATTERN } from "@/lib/license";
import { ApiError, getClientIp, rateLimit, readJson } from "@/lib/security";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NO_STORE = { "cache-control": "no-store" } as const;

export async function POST(request: Request) {
  const limit = await rateLimit("account-lookup", getClientIp(request), 30, 60_000);
  if (!limit.allowed) {
    return NextResponse.json(
      { ok: false, error: "Too many lookups. Try again shortly." },
      { status: 429, headers: { ...NO_STORE, "retry-after": String(limit.retryAfter) } },
    );
  }

  try {
    const body = await readJson<{ plusKey?: unknown }>(request, 2_000);
    const raw = typeof body.plusKey === "string" ? body.plusKey.trim().toUpperCase() : "";
    if (!PLUS_PATTERN.test(raw)) {
      return NextResponse.json({ ok: true, plus: false }, { headers: NO_STORE });
    }

    const account = await getAccountByLicense(raw);
    if (!account.plus || !account.plusKey) {
      return NextResponse.json({ ok: true, plus: false }, { headers: NO_STORE });
    }

    let ticketToken = account.ticketToken;
    if (!ticketToken) {
      const purchase = account.ticketId ? await getPurchaseById(account.ticketId) : null;
      if (purchase) {
        const updated = await ensureTicketForPurchase(purchase);
        ticketToken = updated.ticketToken;
      }
    }

    return NextResponse.json(
      {
        ok: true,
        plus: true,
        plusKey: account.plusKey,
        ticketToken: ticketToken ?? null,
      },
      { headers: NO_STORE },
    );
  } catch (error) {
    if (error instanceof ApiError) {
      return NextResponse.json(
        { ok: false, error: error.message },
        { status: error.status, headers: NO_STORE },
      );
    }
    console.error("account lookup failed", error);
    return NextResponse.json(
      { ok: false, error: "Could not look up that key." },
      { status: 500, headers: NO_STORE },
    );
  }
}

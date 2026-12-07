import { NextResponse } from "next/server";
import {
  addTicketMessage,
  getPurchaseById,
  getTicketByToken,
  toPublicTicket,
} from "@/lib/store";
import { ApiError, getClientIp, rateLimit, readJson } from "@/lib/security";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NO_STORE = { "cache-control": "no-store" } as const;

function publicOrder(purchase: Awaited<ReturnType<typeof getPurchaseById>>) {
  if (!purchase) return null;
  return {
    coin: purchase.coin,
    status: purchase.status,
    plusKey: purchase.plusKey,
    contact: purchase.contact,
    createdAt: purchase.createdAt,
    reviewedAt: purchase.reviewedAt,
  };
}

export async function GET(
  request: Request,
  { params }: { params: Promise<{ token: string }> },
) {
  const limit = await rateLimit("ticket-read", getClientIp(request), 180, 60_000);
  if (!limit.allowed) {
    return NextResponse.json(
      { ok: false, error: "Too many requests." },
      { status: 429, headers: { ...NO_STORE, "retry-after": String(limit.retryAfter) } },
    );
  }

  const { token } = await params;
  try {
    const ticket = await getTicketByToken(token);
    if (!ticket) {
      return NextResponse.json(
        { ok: false, error: "Ticket not found." },
        { status: 404, headers: NO_STORE },
      );
    }
    const purchase = ticket.purchaseId ? await getPurchaseById(ticket.purchaseId) : null;
    return NextResponse.json(
      { ok: true, ticket: toPublicTicket(ticket, purchase, { brandFiles: true }), order: publicOrder(purchase) },
      { headers: NO_STORE },
    );
  } catch (error) {
    console.error("ticket read failed", error);
    return NextResponse.json(
      { ok: false, error: "Could not load this ticket." },
      { status: 500, headers: NO_STORE },
    );
  }
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ token: string }> },
) {
  const { token } = await params;
  const ticket = await getTicketByToken(token);
  if (!ticket) {
    return NextResponse.json(
      { ok: false, error: "Ticket not found." },
      { status: 404, headers: NO_STORE },
    );
  }
  if (ticket.status === "closed") {
    return NextResponse.json(
      { ok: false, error: "This ticket is closed. Ask staff to reopen it." },
      { status: 409, headers: NO_STORE },
    );
  }

  const limit = await rateLimit("ticket-message", ticket.id, 20, 5 * 60_000);
  if (!limit.allowed) {
    return NextResponse.json(
      { ok: false, error: "You are sending messages too quickly." },
      { status: 429, headers: { ...NO_STORE, "retry-after": String(limit.retryAfter) } },
    );
  }

  try {
    const body = await readJson<{ message?: unknown }>(request, 8_000);
    const message = typeof body.message === "string" ? body.message : "";
    if (!message.trim()) {
      return NextResponse.json(
        { ok: false, error: "Write a message first." },
        { status: 400, headers: NO_STORE },
      );
    }
    const updated = await addTicketMessage(ticket.id, "buyer", message);
    const purchase = updated.purchaseId ? await getPurchaseById(updated.purchaseId) : null;
    return NextResponse.json(
      { ok: true, ticket: toPublicTicket(updated, purchase, { brandFiles: true }) },
      { headers: NO_STORE },
    );
  } catch (error) {
    if (error instanceof ApiError) {
      return NextResponse.json(
        { ok: false, error: error.message },
        { status: error.status, headers: NO_STORE },
      );
    }
    console.error("ticket message failed", error);
    return NextResponse.json(
      { ok: false, error: "Could not send that message." },
      { status: 500, headers: NO_STORE },
    );
  }
}

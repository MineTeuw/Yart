import { NextResponse } from "next/server";
import { isAdmin } from "@/lib/auth";
import {
  addTicketMessage,
  deleteTicket,
  getPurchaseById,
  getTicket,
  toPublicTicket,
  updateTicketStatus,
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
const ID_PATTERN = /^[0-9a-f-]{20,40}$/i;

async function guard() {
  if (!(await isAdmin())) {
    return NextResponse.json({ ok: false, error: "Unauthorized." }, { status: 401, headers: NO_STORE });
  }
  return null;
}

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const denied = await guard();
  if (denied) return denied;

  const { id } = await params;
  if (!ID_PATTERN.test(id)) {
    return NextResponse.json({ ok: false, error: "Invalid ticket." }, { status: 400, headers: NO_STORE });
  }
  try {
    const ticket = await getTicket(id);
    if (!ticket) {
      return NextResponse.json({ ok: false, error: "Ticket not found." }, { status: 404, headers: NO_STORE });
    }
    const purchase = ticket.purchaseId ? await getPurchaseById(ticket.purchaseId) : null;
    return NextResponse.json(
      {
        ok: true,
        ticket: toPublicTicket(ticket, purchase),
        order: purchase,
      },
      { headers: NO_STORE },
    );
  } catch (error) {
    console.error("admin ticket read failed", error);
    return NextResponse.json(
      { ok: false, error: "Could not load that ticket." },
      { status: 500, headers: NO_STORE },
    );
  }
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const denied = await guard();
  if (denied) return denied;

  const limit = await rateLimit("admin-ticket-write", getClientIp(request), 120, 60_000);
  if (!limit.allowed) {
    return NextResponse.json(
      { ok: false, error: "Slow down for a moment." },
      { status: 429, headers: { ...NO_STORE, "retry-after": String(limit.retryAfter) } },
    );
  }

  const { id } = await params;
  if (!ID_PATTERN.test(id)) {
    return NextResponse.json({ ok: false, error: "Invalid ticket." }, { status: 400, headers: NO_STORE });
  }

  try {
    const body = await readJson<{ message?: unknown; status?: unknown }>(request, 8_000);
    const message = typeof body.message === "string" ? body.message.slice(0, 4000) : "";
    const status = body.status === "open" || body.status === "closed" ? body.status : null;

    if (!message.trim() && !status) {
      return NextResponse.json(
        { ok: false, error: "Write a message or choose a ticket status." },
        { status: 400, headers: NO_STORE },
      );
    }

    const existing = await getTicket(id);
    if (!existing) {
      return NextResponse.json({ ok: false, error: "Ticket not found." }, { status: 404, headers: NO_STORE });
    }

    let ticket = existing;
    if (message.trim()) {
      ticket = await addTicketMessage(id, "admin", message);
    }
    if (status && status !== ticket.status) {
      ticket = await updateTicketStatus(id, status, "admin");
    }

    const purchase = ticket.purchaseId ? await getPurchaseById(ticket.purchaseId) : null;
    return NextResponse.json(
      { ok: true, ticket: toPublicTicket(ticket, purchase), order: purchase },
      { headers: NO_STORE },
    );
  } catch (error) {
    if (error instanceof ApiError) {
      return NextResponse.json(
        { ok: false, error: error.message },
        { status: error.status, headers: NO_STORE },
      );
    }
    console.error("admin ticket write failed", error);
    return NextResponse.json(
      { ok: false, error: "Could not update that ticket." },
      { status: 500, headers: NO_STORE },
    );
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const denied = await guard();
  if (denied) return denied;

  const limit = await rateLimit("admin-ticket-delete", getClientIp(request), 30, 60_000);
  if (!limit.allowed) {
    return NextResponse.json(
      { ok: false, error: "Slow down for a moment." },
      { status: 429, headers: { ...NO_STORE, "retry-after": String(limit.retryAfter) } },
    );
  }

  const { id } = await params;
  if (!ID_PATTERN.test(id)) {
    return NextResponse.json({ ok: false, error: "Invalid ticket." }, { status: 400, headers: NO_STORE });
  }

  try {
    const removed = await deleteTicket(id);
    if (!removed) {
      return NextResponse.json({ ok: false, error: "Ticket not found." }, { status: 404, headers: NO_STORE });
    }
    return NextResponse.json({ ok: true }, { headers: NO_STORE });
  } catch (error) {
    console.error("admin ticket delete failed", error);
    return NextResponse.json(
      { ok: false, error: "Could not delete that ticket." },
      { status: 500, headers: NO_STORE },
    );
  }
}

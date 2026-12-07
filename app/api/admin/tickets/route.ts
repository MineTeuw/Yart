import { NextResponse } from "next/server";
import { isAdmin } from "@/lib/auth";
import { listPurchases, listTickets } from "@/lib/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NO_STORE = { "cache-control": "no-store" } as const;

export async function GET() {
  if (!(await isAdmin())) {
    return NextResponse.json({ ok: false, error: "Unauthorized." }, { status: 401, headers: NO_STORE });
  }

  try {
    const [tickets, purchases] = await Promise.all([listTickets(), listPurchases()]);
    const byId = new Map(purchases.map((purchase) => [purchase.id, purchase]));
    return NextResponse.json(
      {
        ok: true,
        tickets: tickets.map((ticket) => {
          const purchase = ticket.purchaseId ? byId.get(ticket.purchaseId) : undefined;
          return {
            id: ticket.id,
            subject: ticket.subject,
            status: ticket.status,
            createdAt: ticket.createdAt,
            updatedAt: ticket.updatedAt,
            messageCount: ticket.messages.length,
            memberName: ticket.memberName ?? null,
            files: ticket.files.map(({ id, name, size, createdAt }) => ({ id, name, size, createdAt })),
            lastMessage: ticket.messages[ticket.messages.length - 1]?.body ?? "",
            order: purchase
              ? {
                  id: purchase.id,
                  coin: purchase.coin,
                  contact: purchase.contact,
                  plusKey: purchase.plusKey,
                  createdAt: purchase.createdAt,
                }
              : null,
          };
        }),
      },
      { headers: NO_STORE },
    );
  } catch (error) {
    console.error("admin tickets failed", error);
    return NextResponse.json(
      { ok: false, error: "Could not load tickets." },
      { status: 500, headers: NO_STORE },
    );
  }
}

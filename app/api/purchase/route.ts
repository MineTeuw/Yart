import { after, NextResponse } from "next/server";
import { coinById, site } from "@/lib/config";
import {
  autoVerifyPurchase,
  createPurchase,
  getOverview,
  hasPurchaseWithTxid,
  isCheckoutOpen,
  toPublicPurchase,
} from "@/lib/store";
import { validateTxid } from "@/lib/txid";
import { ApiError, getClientIp, rateLimit, readJson } from "@/lib/security";
import { notifyStaff } from "@/lib/notify";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NO_STORE = { "cache-control": "no-store" } as const;

export async function GET(request: Request) {
  const limit = await rateLimit("checkout-overview", getClientIp(request), 120, 60_000);
  if (!limit.allowed) {
    return NextResponse.json(
      { ok: false, error: "Too many requests." },
      { status: 429, headers: { ...NO_STORE, "retry-after": String(limit.retryAfter) } },
    );
  }
  try {
    const [overview, open] = await Promise.all([getOverview(), isCheckoutOpen()]);
    return NextResponse.json(
      {
        ok: true,
        active: overview.active,
        queueLength: overview.queueLength,
        open,
      },
      { headers: NO_STORE },
    );
  } catch (error) {
    console.error("purchase overview failed", error);
    return NextResponse.json(
      { ok: false, error: "Could not load the checkout status." },
      { status: 500, headers: NO_STORE },
    );
  }
}

export async function POST(request: Request) {
  const ip = getClientIp(request);
  const limit = await rateLimit("purchase-create", ip, 6, 10 * 60_000);
  if (!limit.allowed) {
    return NextResponse.json(
      { ok: false, error: "Too many checkout attempts. Try again later." },
      { status: 429, headers: { ...NO_STORE, "retry-after": String(limit.retryAfter) } },
    );
  }

  try {
    const body = await readJson<{ coin?: unknown; txid?: unknown; contact?: unknown }>(request, 8_000);

    const coinId = typeof body.coin === "string" ? body.coin : "";
    const coin = coinById(coinId);
    if (!coin) {
      return NextResponse.json(
        { ok: false, error: "Choose a payment network." },
        { status: 400, headers: NO_STORE },
      );
    }
    if (!coin.address.trim()) {
      return NextResponse.json(
        {
          ok: false,
          error: `${coin.name} checkout is not open yet. Choose another network or check back soon.`,
        },
        { status: 503, headers: NO_STORE },
      );
    }
    if (!(await isCheckoutOpen())) {
      return NextResponse.json(
        { ok: false, error: "The checkout is paused right now. Check back shortly." },
        { status: 503, headers: NO_STORE },
      );
    }

    const txid = typeof body.txid === "string" ? body.txid.trim() : "";
    if (!txid) {
      return NextResponse.json(
        { ok: false, error: "Paste your transaction ID." },
        { status: 400, headers: NO_STORE },
      );
    }
    const txidError = validateTxid(coin.id, txid);
    if (txidError) {
      return NextResponse.json({ ok: false, error: txidError }, { status: 400, headers: NO_STORE });
    }
    if (await hasPurchaseWithTxid(coin.id, txid)) {
      return NextResponse.json(
        { ok: false, error: "That transaction ID is already in the verification queue." },
        { status: 409, headers: NO_STORE },
      );
    }

    const contact =
      typeof body.contact === "string"
        ? body.contact.replace(/[\u0000-\u001f\u007f]/g, "").trim().slice(0, 80)
        : undefined;

    const result = await createPurchase({ coin: coin.id, txid, contact });

    const auto = await autoVerifyPurchase(result.purchase.id);
    const purchase = auto?.purchase ?? result.purchase;

    if (auto?.verified) {
      after(() =>
        notifyStaff(
          `Yart+ unlocked automatically · ${coin.symbol} $${site.priceUsd} · ${purchase.txid.slice(0, 10)}…`,
        ),
      );
    } else if (auto?.rejected) {
      after(() =>
        notifyStaff(
          `Yart+ payment rejected automatically · ${coin.symbol} · ${purchase.note ?? "did not match the Yart address"}`,
        ),
      );
    }

    return NextResponse.json(
      {
        ok: true,
        state:
          purchase.status === "approved" || purchase.status === "rejected"
            ? purchase.status
            : result.state,
        purchase: toPublicPurchase(purchase, result.position),
        accessToken: purchase.accessToken,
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
    console.error("purchase create failed", error);
    return NextResponse.json(
      { ok: false, error: "The checkout is temporarily unavailable. Please try again in a moment." },
      { status: 500, headers: NO_STORE },
    );
  }
}

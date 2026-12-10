import { after, NextResponse } from "next/server";
import { claimAccount } from "@/lib/store";
import { isValidAccountName } from "@/lib/account";
import { notifyStaff } from "@/lib/notify";
import { ApiError, getClientIp, rateLimit, readJson } from "@/lib/security";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NO_STORE = { "cache-control": "no-store" } as const;
const MINECRAFT_PATTERN = /^[A-Za-z0-9_]{3,16}$/;

export async function POST(request: Request) {
  const limit = await rateLimit("account-claim", getClientIp(request), 6, 10 * 60_000);
  if (!limit.allowed) {
    return NextResponse.json(
      { ok: false, error: "Too many name claims from this connection. Try again later." },
      { status: 429, headers: { ...NO_STORE, "retry-after": String(limit.retryAfter) } },
    );
  }

  try {
    const body = await readJson<{ name?: unknown; minecraft?: unknown }>(request, 2_000);
    const name = typeof body.name === "string" ? body.name.trim() : "";
    const minecraft = typeof body.minecraft === "string" ? body.minecraft.trim() : "";

    if (!isValidAccountName(name)) {
      return NextResponse.json(
        {
          ok: false,
          error: "Pick a name with 3-20 letters, numbers or underscores.",
        },
        { status: 400, headers: NO_STORE },
      );
    }

    if (!MINECRAFT_PATTERN.test(minecraft)) {
      return NextResponse.json(
        {
          ok: false,
          error: "Enter your Minecraft username (3-16 letters, numbers or underscores).",
        },
        { status: 400, headers: NO_STORE },
      );
    }

    const result = await claimAccount(name, minecraft);
    if (!result.ok) {
      return NextResponse.json(
        {
          ok: false,
          error:
            result.reason === "minecraft-taken"
              ? "That Minecraft username is already linked to another account. Use the account you already own or contact support."
              : "That name is already claimed. Pick another one.",
        },
        { status: 409, headers: NO_STORE },
      );
    }

    after(() =>
      notifyStaff(`New account: ${result.account.name} · MC ${result.account.minecraft ?? "—"}`),
    );

    return NextResponse.json(
      {
        ok: true,
        account: {
          name: result.account.name,
          key: result.account.key,
          minecraft: result.account.minecraft ?? null,
          plus: false,
          plusKey: null,
          createdAt: result.account.createdAt,
        },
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
    console.error("account claim failed", error);
    return NextResponse.json(
      { ok: false, error: "Could not claim that name. Try again in a moment." },
      { status: 500, headers: NO_STORE },
    );
  }
}

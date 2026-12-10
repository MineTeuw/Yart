import { NextResponse } from "next/server";
import { loginAccount } from "@/lib/store";
import { normalizeAccountKey } from "@/lib/account";
import { ApiError, getClientIp, rateLimit, readJson } from "@/lib/security";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NO_STORE = { "cache-control": "no-store" } as const;

export async function POST(request: Request) {
  const limit = await rateLimit("account-login", getClientIp(request), 12, 10 * 60_000);
  if (!limit.allowed) {
    return NextResponse.json(
      { ok: false, error: "Too many sign-in attempts. Try again later." },
      { status: 429, headers: { ...NO_STORE, "retry-after": String(limit.retryAfter) } },
    );
  }

  try {
    const body = await readJson<{ name?: unknown; key?: unknown }>(request, 2_000);
    const name = typeof body.name === "string" ? body.name.trim() : "";
    const key = typeof body.key === "string" ? normalizeAccountKey(body.key) : "";

    if (!name || !key) {
      return NextResponse.json(
        { ok: false, error: "Enter your claimed name and your key." },
        { status: 400, headers: NO_STORE },
      );
    }

    const account = await loginAccount(name, key);
    if (!account) {
      return NextResponse.json(
        { ok: false, error: "That name and key do not match." },
        { status: 401, headers: NO_STORE },
      );
    }

    return NextResponse.json(
      {
        ok: true,
        account: {
          name: account.name,
          key: account.key,
          minecraft: account.minecraft ?? null,
          plus: Boolean(account.plusKey),
          plusKey: account.plusKey ?? null,
          createdAt: account.createdAt,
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
    console.error("account login failed", error);
    return NextResponse.json(
      { ok: false, error: "Could not sign you in. Try again in a moment." },
      { status: 500, headers: NO_STORE },
    );
  }
}

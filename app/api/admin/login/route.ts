import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import {
  ADMIN_COOKIE,
  adminConfigured,
  adminCookieOptions,
  createAdminToken,
  verifyPassword,
} from "@/lib/auth";
import {
  ApiError,
  getClientIp,
  isSameOrigin,
  peekRateLimit,
  rateLimit,
  readJson,
  resetRateLimit,
} from "@/lib/security";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_FAILED = 5;
const FAIL_LOCK_MS = 10 * 60 * 1000;
const NO_STORE = { "cache-control": "no-store" } as const;

function deny(status: number, error: string, retryAfter?: number) {
  return NextResponse.json(
    { ok: false, error },
    {
      status,
      headers: retryAfter
        ? { ...NO_STORE, "retry-after": String(retryAfter) }
        : NO_STORE,
    },
  );
}

export async function POST(request: Request) {
  if (!adminConfigured()) {
    return deny(503, "Staff sign-in is unavailable right now.");
  }
  if (!isSameOrigin(request)) {
    return deny(403, "Cross-site request blocked.");
  }

  const ip = getClientIp(request);

  // Cooldown after repeated wrong passwords. This is server-side only; the
  // password and failure counters never reach the browser.
  const failures = await peekRateLimit("admin-fail", ip);
  if (failures.count >= MAX_FAILED) {
    const minutes = Math.max(1, Math.ceil(failures.retryAfter / 60));
    return deny(
      429,
      `Too many wrong passwords. Try again in ${minutes} minute${minutes === 1 ? "" : "s"}.`,
      failures.retryAfter,
    );
  }

  const [perMinute, perHour] = await Promise.all([
    rateLimit("admin-login-min", ip, 8, 60_000),
    rateLimit("admin-login-hour", ip, 40, 60 * 60 * 1000),
  ]);
  if (!perMinute.allowed || !perHour.allowed) {
    return deny(
      429,
      "Too many attempts. Wait a few minutes and try again.",
      Math.max(perMinute.retryAfter, perHour.retryAfter),
    );
  }

  let password = "";
  try {
    const body = await readJson<{ password?: unknown }>(request, 4_000);
    password = typeof body.password === "string" ? body.password : "";
  } catch (error) {
    if (error instanceof ApiError) return deny(error.status, error.message);
    return deny(400, "Invalid request.");
  }

  if (!password || password.length > 256 || !verifyPassword(password)) {
    await rateLimit("admin-fail", ip, MAX_FAILED, FAIL_LOCK_MS);
    // Small fixed delay makes rapid guessing less useful without blocking the
    // event loop for legitimate sign-ins.
    await new Promise((resolve) => setTimeout(resolve, 350));
    return deny(401, "Wrong password.");
  }

  await Promise.all([
    resetRateLimit("admin-fail", ip),
    resetRateLimit("admin-login-min", ip),
  ]);

  const store = await cookies();
  store.set(ADMIN_COOKIE, createAdminToken(), adminCookieOptions());

  return NextResponse.json({ ok: true }, { headers: NO_STORE });
}

export async function DELETE(request: Request) {
  if (!isSameOrigin(request)) {
    return deny(403, "Cross-site request blocked.");
  }
  const store = await cookies();
  store.delete(ADMIN_COOKIE);
  return NextResponse.json({ ok: true }, { headers: NO_STORE });
}

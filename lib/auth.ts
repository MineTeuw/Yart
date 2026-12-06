import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";

export const ADMIN_COOKIE = "yart_admin";

export function getAdminPassword(): string {
  if (process.env.ADMIN_PASSWORD) return process.env.ADMIN_PASSWORD;
  return process.env.NODE_ENV === "production" ? "" : "yart-admin";
}

export function getAdminSecret(): string {
  if (process.env.ADMIN_SECRET) return process.env.ADMIN_SECRET;
  const password = getAdminPassword();
  if (password) return `yart-session:${password}`;
  return process.env.NODE_ENV === "production" ? "" : "yart-development-secret";
}

export function adminConfigured(): boolean {
  return Boolean(getAdminPassword()) && Boolean(getAdminSecret());
}

function sessionTtlMs(): number {
  const hours = Number(process.env.ADMIN_SESSION_HOURS || 8);
  const safe = Number.isFinite(hours) ? Math.min(Math.max(hours, 1), 72) : 8;
  return safe * 60 * 60 * 1000;
}

interface SessionPayload {
  v: 1;
  sid: string;
  iat: number;
  exp: number;
}

function sign(payload: string): string {
  return createHmac("sha256", getAdminSecret()).update(payload).digest("base64url");
}

function safeEqual(a: string, b: string): boolean {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  if (left.length !== right.length) return false;
  return timingSafeEqual(left, right);
}

export function createAdminToken(): string {
  const now = Date.now();
  const payload: SessionPayload = {
    v: 1,
    sid: randomBytes(18).toString("base64url"),
    iat: now,
    exp: now + sessionTtlMs(),
  };
  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  return `${encoded}.${sign(encoded)}`;
}

export function verifyAdminToken(token: string | undefined | null): boolean {
  if (!token || token.length < 40 || token.length > 512) return false;
  if (!getAdminSecret()) return false;
  const [encoded, signature, extra] = token.split(".");
  if (!encoded || !signature || extra) return false;
  if (!safeEqual(signature, sign(encoded))) return false;

  try {
    const payload = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8")) as SessionPayload;
    if (payload.v !== 1) return false;
    if (typeof payload.exp !== "number" || typeof payload.iat !== "number") return false;
    const now = Date.now();
    if (payload.exp <= now) return false;
    if (payload.iat > now + 60_000) return false;
    return true;
  } catch {
    return false;
  }
}

export function verifyPassword(password: string): boolean {
  const expected = getAdminPassword();
  if (!expected) return false;
  const left = createHash("sha256").update(password, "utf8").digest();
  const right = createHash("sha256").update(expected, "utf8").digest();
  return timingSafeEqual(left, right);
}

export function adminCookieOptions() {
  return {
    httpOnly: true,
    sameSite: "strict" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: Math.floor(sessionTtlMs() / 1000),
  };
}

export async function isAdmin(): Promise<boolean> {
  const store = await cookies();
  return verifyAdminToken(store.get(ADMIN_COOKIE)?.value);
}

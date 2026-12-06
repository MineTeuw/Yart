import { Redis } from "@upstash/redis";

/* ------------------------------------------------------------------ */
/* Rate limiting                                                       */
/* ------------------------------------------------------------------ */

const redisUrl = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const redisToken = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
const redis = redisUrl && redisToken ? new Redis({ url: redisUrl, token: redisToken }) : null;

const buckets = new Map<string, { count: number; resetAt: number }>();
let lastSweep = 0;

function sweep(now: number) {
  if (now - lastSweep < 60_000) return;
  lastSweep = now;
  for (const [key, record] of buckets) {
    if (record.resetAt <= now) buckets.delete(key);
  }
}

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfter: number;
}

export interface RateLimitPeek {
  count: number;
  retryAfter: number;
}

function bucketKey(namespace: string, identifier: string): string {
  const safeId = identifier.replace(/[^a-zA-Z0-9:._-]/g, "").slice(0, 120) || "anon";
  return `yart:rl:${namespace}:${safeId}`;
}

/** Reads a bucket without consuming an attempt. */
export async function peekRateLimit(
  namespace: string,
  identifier: string,
): Promise<RateLimitPeek> {
  const key = bucketKey(namespace, identifier);
  if (redis) {
    try {
      const [count, ttl] = await Promise.all([redis.get<number>(key), redis.ttl(key)]);
      return { count: Number(count || 0), retryAfter: Math.max(0, ttl || 0) };
    } catch {
      // Fall through to memory.
    }
  }
  const record = buckets.get(key);
  if (!record || record.resetAt <= Date.now()) return { count: 0, retryAfter: 0 };
  return {
    count: record.count,
    retryAfter: Math.max(1, Math.ceil((record.resetAt - Date.now()) / 1000)),
  };
}

/** Clears a bucket, e.g. after a successful admin login. */
export async function resetRateLimit(namespace: string, identifier: string): Promise<void> {
  const key = bucketKey(namespace, identifier);
  if (redis) {
    try {
      await redis.del(key);
    } catch {
      // Ignore: the limiter still works in memory.
    }
  }
  buckets.delete(key);
}

/**
 * Fixed-window rate limit. Uses Upstash Redis when configured so limits
 * survive serverless invocations, with a per-process fallback otherwise.
 */
export async function rateLimit(
  namespace: string,
  identifier: string,
  limit: number,
  windowMs: number,
): Promise<RateLimitResult> {
  const now = Date.now();
  const safeId = identifier.replace(/[^a-zA-Z0-9:._-]/g, "").slice(0, 120) || "anon";
  const key = `yart:rl:${namespace}:${safeId}`;
  const windowSeconds = Math.max(1, Math.ceil(windowMs / 1000));

  if (redis) {
    try {
      const count = await redis.incr(key);
      if (count === 1) await redis.expire(key, windowSeconds);
      const ttl = await redis.ttl(key);
      return {
        allowed: count <= limit,
        remaining: Math.max(0, limit - count),
        retryAfter: Math.max(1, ttl > 0 ? ttl : windowSeconds),
      };
    } catch {
      // Fall through to the in-memory limiter so security never fails open.
    }
  }

  sweep(now);
  const record = buckets.get(key);
  if (!record || record.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return { allowed: true, remaining: limit - 1, retryAfter: Math.ceil(windowMs / 1000) };
  }
  record.count += 1;
  return {
    allowed: record.count <= limit,
    remaining: Math.max(0, limit - record.count),
    retryAfter: Math.max(1, Math.ceil((record.resetAt - now) / 1000)),
  };
}

/* ------------------------------------------------------------------ */
/* Request helpers                                                     */
/* ------------------------------------------------------------------ */

export function getClientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0]!.trim();
  return (
    request.headers.get("x-real-ip") ||
    request.headers.get("cf-connecting-ip") ||
    "unknown"
  );
}

export function allowedOrigins(request: Request): Set<string> {
  const origins = new Set<string>();
  try {
    origins.add(new URL(request.url).origin);
  } catch {
    // Ignore malformed request URLs.
  }
  const configured = [process.env.NEXT_PUBLIC_SITE_URL, process.env.SITE_ORIGIN]
    .filter(Boolean)
    .join(",");
  for (const value of configured.split(",")) {
    const trimmed = value.trim();
    if (!trimmed) continue;
    try {
      origins.add(new URL(trimmed).origin);
    } catch {
      // Ignore invalid configured origins.
    }
  }
  return origins;
}

/**
 * Blocks cross-site state-changing requests. SameSite cookies already help,
 * but this also protects the unauthenticated purchase endpoints from being
 * driven by a third-party page.
 */
export function isSameOrigin(request: Request): boolean {
  const fetchSite = request.headers.get("sec-fetch-site");
  if (fetchSite && fetchSite !== "same-origin" && fetchSite !== "same-site" && fetchSite !== "none") {
    return false;
  }
  const origin = request.headers.get("origin");
  if (!origin) {
    // Non-browser clients do not send Origin. Reject obvious cross-site
    // Referer values, otherwise allow server-to-server calls.
    const referer = request.headers.get("referer");
    if (!referer) return true;
    try {
      return allowedOrigins(request).has(new URL(referer).origin);
    } catch {
      return false;
    }
  }
  try {
    return allowedOrigins(request).has(new URL(origin).origin);
  } catch {
    return false;
  }
}

export class ApiError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

export async function readJson<T>(request: Request, maxBytes = 32_000): Promise<T> {
  if (!isSameOrigin(request)) {
    throw new ApiError("Cross-site request blocked.", 403);
  }
  const contentType = request.headers.get("content-type") || "";
  if (!contentType.toLowerCase().includes("application/json")) {
    throw new ApiError("Expected a JSON request.", 415);
  }
  const declared = Number(request.headers.get("content-length") || 0);
  if (declared && declared > maxBytes) {
    throw new ApiError("Request body is too large.", 413);
  }
  const text = await request.text();
  if (text.length > maxBytes) {
    throw new ApiError("Request body is too large.", 413);
  }
  try {
    return JSON.parse(text) as T;
  } catch {
    throw new ApiError("Invalid JSON body.", 400);
  }
}

/** Optional IP allowlist for everything under /admin. */

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

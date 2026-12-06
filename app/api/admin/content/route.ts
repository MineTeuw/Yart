import { NextResponse } from "next/server";
import { isAdmin } from "@/lib/auth";
import {
  addChangelogEntry,
  deleteChangelogEntry,
  getContent,
  updateSettings,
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

export async function GET() {
  if (!(await isAdmin())) {
    return NextResponse.json({ ok: false, error: "Unauthorized." }, { status: 401, headers: NO_STORE });
  }
  try {
    const content = await getContent();
    return NextResponse.json({ ok: true, ...content }, { headers: NO_STORE });
  } catch (error) {
    console.error("admin content read failed", error);
    return NextResponse.json(
      { ok: false, error: "Could not load site content." },
      { status: 500, headers: NO_STORE },
    );
  }
}

export async function POST(request: Request) {
  if (!(await isAdmin())) {
    return NextResponse.json({ ok: false, error: "Unauthorized." }, { status: 401, headers: NO_STORE });
  }

  const limit = await rateLimit("admin-content", getClientIp(request), 60, 60_000);
  if (!limit.allowed) {
    return NextResponse.json(
      { ok: false, error: "Slow down for a moment." },
      { status: 429, headers: { ...NO_STORE, "retry-after": String(limit.retryAfter) } },
    );
  }

  try {
    const body = await readJson<Record<string, unknown>>(request, 20_000);

    if (body.action === "addChangelog") {
      const version = typeof body.version === "string" ? body.version : "";
      const title = typeof body.title === "string" ? body.title : "";
      const text = typeof body.body === "string" ? body.body : "";
      const date = typeof body.date === "string" ? body.date : "";
      const entry = await addChangelogEntry({ version, title, body: text, date });
      return NextResponse.json({ ok: true, entry }, { headers: NO_STORE });
    }

    if (body.action === "deleteChangelog") {
      const id = typeof body.id === "string" ? body.id : "";
      if (!/^[A-Za-z0-9_-]{1,80}$/.test(id)) {
        return NextResponse.json(
          { ok: false, error: "Invalid changelog entry." },
          { status: 400, headers: NO_STORE },
        );
      }
      await deleteChangelogEntry(id);
      return NextResponse.json({ ok: true }, { headers: NO_STORE });
    }

    if (body.action === "updateSettings") {
      const patch: {
        announcement?: string;
        announcementEnabled?: boolean;
        checkoutOpen?: boolean;
      } = {};
      if (typeof body.announcement === "string") patch.announcement = body.announcement.slice(0, 240);
      if (typeof body.announcementEnabled === "boolean") patch.announcementEnabled = body.announcementEnabled;
      if (typeof body.checkoutOpen === "boolean") patch.checkoutOpen = body.checkoutOpen;
      const settings = await updateSettings(patch);
      return NextResponse.json({ ok: true, settings }, { headers: NO_STORE });
    }

    return NextResponse.json(
      { ok: false, error: "Unknown content action." },
      { status: 400, headers: NO_STORE },
    );
  } catch (error) {
    if (error instanceof ApiError) {
      return NextResponse.json(
        { ok: false, error: error.message },
        { status: error.status, headers: NO_STORE },
      );
    }
    const message = error instanceof Error ? error.message : "Could not update site content.";
    console.error("admin content write failed", error);
    return NextResponse.json({ ok: false, error: message }, { status: 400, headers: NO_STORE });
  }
}

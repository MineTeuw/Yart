import { NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { isAdmin } from "@/lib/auth";
import { addTicketFile, addTicketMessage, getTicket } from "@/lib/store";
import { MAX_JAR_BYTES, storeJar, UploadError } from "@/lib/files";
import {
  getClientIp,
  isSameOrigin,
  rateLimit,
} from "@/lib/security";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NO_STORE = { "cache-control": "no-store" } as const;
const ID_PATTERN = /^[0-9a-f-]{20,40}$/i;

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  if (!(await isAdmin())) {
    return NextResponse.json({ ok: false, error: "Unauthorized." }, { status: 401, headers: NO_STORE });
  }
  if (!isSameOrigin(request)) {
    return NextResponse.json(
      { ok: false, error: "Cross-site request blocked." },
      { status: 403, headers: NO_STORE },
    );
  }

  const { id } = await params;
  if (!ID_PATTERN.test(id)) {
    return NextResponse.json({ ok: false, error: "Invalid ticket." }, { status: 400, headers: NO_STORE });
  }

  const limit = await rateLimit("admin-upload", getClientIp(request), 20, 60_000);
  if (!limit.allowed) {
    return NextResponse.json(
      { ok: false, error: "Too many uploads. Wait a moment." },
      { status: 429, headers: { ...NO_STORE, "retry-after": String(limit.retryAfter) } },
    );
  }

  const declared = Number(request.headers.get("content-length") || 0);
  if (declared && declared > MAX_JAR_BYTES + 1_500_000) {
    return NextResponse.json(
      { ok: false, error: "That upload is too large." },
      { status: 413, headers: NO_STORE },
    );
  }

  try {
    const ticket = await getTicket(id);
    if (!ticket) {
      return NextResponse.json({ ok: false, error: "Ticket not found." }, { status: 404, headers: NO_STORE });
    }

    const form = await request.formData();
    const file = form.get("file");
    if (!(file instanceof File)) {
      return NextResponse.json(
        { ok: false, error: "Choose a .jar file to upload." },
        { status: 400, headers: NO_STORE },
      );
    }

    const stored = await storeJar(file, id);
    const createdAt = Date.now();
    const updated = await addTicketFile(id, {
      id: randomUUID(),
      name: stored.name,
      size: stored.size,
      createdAt,
      storedName: stored.storedName,
      url: stored.url,
    });

    const kb = Math.max(1, Math.round(stored.size / 1024));
    await addTicketMessage(
      id,
      "system",
      `Staff attached your Yart+ build (${kb} KB). Download it from this ticket.`,
    );

    return NextResponse.json(
      {
        ok: true,
        ticket: {
          id: updated.id,
          status: updated.status,
          files: updated.files.map(({ id: fileId, name, size, createdAt: created }) => ({
            id: fileId,
            name,
            size,
            createdAt: created,
          })),
        },
      },
      { headers: NO_STORE },
    );
  } catch (error) {
    if (error instanceof UploadError) {
      return NextResponse.json(
        { ok: false, error: error.message },
        { status: error.status, headers: NO_STORE },
      );
    }
    console.error("ticket upload failed", error);
    return NextResponse.json(
      { ok: false, error: "Could not upload that file." },
      { status: 500, headers: NO_STORE },
    );
  }
}

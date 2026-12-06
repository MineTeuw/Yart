import { NextResponse } from "next/server";
import { isAdmin } from "@/lib/auth";
import { getTicket } from "@/lib/store";
import { readLocalJar } from "@/lib/files";
import { getClientIp, rateLimit } from "@/lib/security";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NO_STORE = { "cache-control": "no-store" } as const;

function contentDisposition(name: string): string {
  const safe = name.replace(/[^\w.\- ]+/g, "_").slice(0, 90) || "yart-build.jar";
  return `attachment; filename="${safe.replace(/"/g, "")}"; filename*=UTF-8''${encodeURIComponent(safe)}`;
}

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string; fileId: string }> },
) {
  if (!(await isAdmin())) {
    return NextResponse.json({ ok: false, error: "Unauthorized." }, { status: 401, headers: NO_STORE });
  }

  const limit = await rateLimit("admin-download", getClientIp(request), 120, 60_000);
  if (!limit.allowed) {
    return NextResponse.json(
      { ok: false, error: "Too many downloads." },
      { status: 429, headers: { ...NO_STORE, "retry-after": String(limit.retryAfter) } },
    );
  }

  const { id, fileId } = await params;
  try {
    const ticket = await getTicket(id);
    if (!ticket) {
      return NextResponse.json({ ok: false, error: "Ticket not found." }, { status: 404, headers: NO_STORE });
    }
    const file = ticket.files.find((entry) => entry.id === fileId);
    if (!file) {
      return NextResponse.json({ ok: false, error: "File not found." }, { status: 404, headers: NO_STORE });
    }

    let bytes: Uint8Array;
    if (file.url) {
      const upstream = await fetch(file.url, { cache: "no-store" });
      if (!upstream.ok) throw new Error(`Blob fetch failed: ${upstream.status}`);
      bytes = new Uint8Array(await upstream.arrayBuffer());
    } else if (file.storedName) {
      bytes = new Uint8Array(await readLocalJar(file.storedName));
    } else {
      throw new Error("File has no storage reference");
    }

    const body = bytes.buffer.slice(
      bytes.byteOffset,
      bytes.byteOffset + bytes.byteLength,
    ) as ArrayBuffer;

    return new Response(body, {
      status: 200,
      headers: {
        ...NO_STORE,
        "content-type": "application/java-archive",
        "content-length": String(bytes.byteLength),
        "content-disposition": contentDisposition(file.name),
        "x-content-type-options": "nosniff",
        "content-security-policy": "default-src 'none'; sandbox",
      },
    });
  } catch (error) {
    console.error("admin file download failed", error);
    return NextResponse.json(
      { ok: false, error: "Could not download that file." },
      { status: 500, headers: NO_STORE },
    );
  }
}

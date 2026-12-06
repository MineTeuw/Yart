import { promises as fs } from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { put } from "@vercel/blob";

const UPLOAD_DIR = path.join(process.cwd(), ".data", "uploads");
export const MAX_JAR_BYTES = 25 * 1024 * 1024;

export class UploadError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.name = "UploadError";
    this.status = status;
  }
}

export function blobConfigured(): boolean {
  return Boolean(process.env.BLOB_READ_WRITE_TOKEN);
}

export interface StoredJar {
  name: string;
  size: number;
  storedName?: string;
  url?: string;
}

export async function storeJar(file: File, ticketId: string): Promise<StoredJar> {
  if (!file || typeof file.arrayBuffer !== "function") {
    throw new UploadError("Choose a .jar file to upload.");
  }
  if (!file.name.toLowerCase().endsWith(".jar")) {
    throw new UploadError("Only .jar files are accepted.");
  }
  if (file.size <= 0) {
    throw new UploadError("That file is empty.");
  }
  if (file.size > MAX_JAR_BYTES) {
    throw new UploadError("That jar is too large. The limit is 25 MB.", 413);
  }

  const bytes = Buffer.from(await file.arrayBuffer());
  // A valid jar is a zip archive: "PK\x03\x04" (or an empty zip signature).
  const isZip = bytes[0] === 0x50 && bytes[1] === 0x4b;
  if (!isZip) {
    throw new UploadError("That file is not a valid .jar archive.");
  }

  const safeName =
    file.name.replace(/[^\w.\- ]+/g, "_").replace(/^\.+/, "").slice(0, 90) || "yart-build.jar";

  if (blobConfigured()) {
    const blob = await put(`tickets/${ticketId}/${randomUUID()}-${safeName}`, bytes, {
      access: "public",
      contentType: "application/java-archive",
      token: process.env.BLOB_READ_WRITE_TOKEN,
      addRandomSuffix: false,
    });
    return { name: safeName, size: bytes.length, url: blob.url };
  }

  if (process.env.VERCEL) {
    throw new UploadError(
      "Jar uploads need a Vercel Blob store. Add BLOB_READ_WRITE_TOKEN to the project environment.",
      503,
    );
  }

  await fs.mkdir(UPLOAD_DIR, { recursive: true });
  const storedName = `${randomUUID()}.jar`;
  await fs.writeFile(path.join(UPLOAD_DIR, storedName), bytes);
  return { name: safeName, size: bytes.length, storedName };
}

export async function readLocalJar(storedName: string): Promise<Buffer> {
  const safe = path.basename(storedName);
  return fs.readFile(path.join(UPLOAD_DIR, safe));
}

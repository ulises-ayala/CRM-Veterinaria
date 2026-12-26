import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import { Readable } from "node:stream";
import { db } from "@/server/db";
import { getRouteStaff } from "@/server/auth/route-auth";
import { attachmentStorageRoot, getAttachmentForClinic, resolveAttachmentPath } from "@/server/services/attachments";
import { ensureLocalFile } from "@/server/file-mirror";

export const dynamic = "force-dynamic";

const notFound = () => new Response("Not found", { status: 404 });
const INLINE = new Set(["application/pdf", "audio/", "video/", "image/"]);

/**
 * Sirve un adjunto de la historia clínica. SOLO staff de la clínica del adjunto (los dueños no ven
 * adjuntos). La clínica se toma de la sesión y se cruza con la base: nunca de la URL.
 * `?thumb=1` devuelve la miniatura (imágenes). Soporta Range para que video y audio se puedan avanzar.
 */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const staff = await getRouteStaff();
  if (!staff) return notFound();
  const { id } = await params;
  const att = await getAttachmentForClinic(db, staff.clinicId, id);
  if (!att) return notFound();

  const wantThumb = new URL(req.url).searchParams.get("thumb") === "1" && att.kind === "IMAGE";
  const file = resolveAttachmentPath(att.clinicId, att.storageKey, wantThumb);
  if (!file) return notFound();
  let size: number;
  try {
    if (!(await ensureLocalFile(db, attachmentStorageRoot(), file))) return notFound();
    size = (await stat(file)).size;
  } catch {
    return notFound();
  }

  const mime = wantThumb ? "image/webp" : att.mimeType;
  const inline = [...INLINE].some((p) => mime.startsWith(p));
  const safeName = att.fileName.replace(/["\\r\n]/g, "_");
  const headers: Record<string, string> = {
    "Content-Type": mime,
    "Cache-Control": "private, max-age=3600",
    "X-Content-Type-Options": "nosniff",
    "Accept-Ranges": "bytes",
    "Content-Disposition": `${inline ? "inline" : "attachment"}; filename="${safeName}"; filename*=UTF-8''${encodeURIComponent(att.fileName)}`,
  };

  const range = /^bytes=(\d*)-(\d*)$/.exec(req.headers.get("range") ?? "");
  if (range && (range[1] || range[2])) {
    let start = range[1] ? Number(range[1]) : size - Number(range[2]);
    let end = range[1] && range[2] ? Number(range[2]) : size - 1;
    start = Math.max(0, start);
    end = Math.min(end, size - 1);
    if (start > end || start >= size) return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${size}` } });
    return new Response(Readable.toWeb(createReadStream(file, { start, end })) as ReadableStream, {
      status: 206,
      headers: { ...headers, "Content-Range": `bytes ${start}-${end}/${size}`, "Content-Length": String(end - start + 1) },
    });
  }
  return new Response(Readable.toWeb(createReadStream(file)) as ReadableStream, { headers: { ...headers, "Content-Length": String(size) } });
}

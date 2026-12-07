/**
 * Archivos subidos (fotos de mascotas, adjuntos): el código trabaja siempre contra un disco local y,
 * si hay `BLOB_READ_WRITE_TOKEN` (Vercel), cada archivo se espeja en Vercel Blob.
 *
 * - En local: `storage/` en el proyecto, sin Blob.
 * - En Vercel: el disco es efímero y de solo lectura salvo `/tmp`. Se escribe en `/tmp/storage`, se sube a Blob
 *   y, al servirlo, si la instancia no lo tiene en `/tmp`, se baja de Blob (queda cacheado mientras viva).
 *
 * La clave en Blob es la ruta relativa a la raíz (`pet-photos/<clinicId>/<uuid>.webp`, `attachments/<clinicId>/<uuid>.pdf`).
 * Por defecto el acceso es privado (store "Private"): los archivos solo salen por nuestras rutas con sesión.
 */
import { randomUUID } from "node:crypto";
import { createWriteStream } from "node:fs";
import { mkdir, readFile, rename, rm, stat } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import type { ReadableStream as WebReadableStream } from "node:stream/web";

export const blobEnabled = () => !!process.env.BLOB_READ_WRITE_TOKEN;
const access = () => (process.env.BLOB_ACCESS === "public" ? "public" : "private");

/** Raíz local por defecto de los archivos subidos. */
export function defaultStorageRoot() {
  return process.env.VERCEL ? path.join(os.tmpdir(), "storage") : path.join(process.cwd(), "storage");
}

function keyOf(root: string, full: string) {
  const rel = path.relative(root, full);
  if (!rel || rel.startsWith("..") || path.isAbsolute(rel)) throw new Error("Ruta fuera del almacenamiento");
  return rel.split(path.sep).join("/");
}

/** Sube a Blob un archivo ya escrito en disco (no hace nada sin Blob). */
export async function mirrorUpload(root: string, full: string, contentType: string) {
  if (!blobEnabled()) return;
  const { put } = await import("@vercel/blob");
  await put(keyOf(root, full), await readFile(full), { access: access(), addRandomSuffix: false, allowOverwrite: true, contentType });
}

/** Borra la copia en Blob (silencioso: si no estaba, no pasa nada). */
export async function mirrorDelete(root: string, full: string) {
  if (!blobEnabled()) return;
  const { del } = await import("@vercel/blob");
  await del(keyOf(root, full)).catch(() => {});
}

/** Borra de Blob todo lo que cuelga de una carpeta (p. ej. los adjuntos de una clínica al reiniciar la demo). */
export async function mirrorDeleteFolder(root: string, dir: string) {
  if (!blobEnabled()) return;
  const { del, list } = await import("@vercel/blob");
  const prefix = `${keyOf(root, dir)}/`;
  let cursor: string | undefined;
  do {
    const page = await list({ prefix, cursor, limit: 1000 });
    if (page.blobs.length) await del(page.blobs.map((b) => b.url));
    cursor = page.hasMore ? page.cursor : undefined;
  } while (cursor);
}

/** Garantiza que el archivo esté en el disco local; con Blob lo baja si falta. `false` si no existe en ningún lado. */
export async function ensureLocalFile(root: string, full: string): Promise<boolean> {
  try {
    await stat(full);
    return true;
  } catch {
    /* no está en disco */
  }
  if (!blobEnabled()) return false;
  const { get } = await import("@vercel/blob");
  const res = await get(keyOf(root, full), { access: access() }).catch(() => null);
  if (!res || !res.stream) return false;
  await mkdir(path.dirname(full), { recursive: true });
  const tmp = `${full}.${randomUUID()}.dl`;
  try {
    await pipeline(Readable.fromWeb(res.stream as unknown as WebReadableStream), createWriteStream(tmp));
    await rename(tmp, full);
  } catch (e) {
    await rm(tmp, { force: true });
    throw e;
  }
  return true;
}

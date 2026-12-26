/**
 * Archivos subidos (fotos de mascotas, adjuntos): el código trabaja siempre contra un disco local y,
 * en producción, cada archivo se copia además a un almacenamiento que persiste.
 *
 * - En local: `storage/` en el proyecto, sin copia.
 * - En Vercel: el disco es efímero y de solo lectura salvo `/tmp`. Se escribe en `/tmp/storage` y se copia a
 *   Vercel Blob si está conectado; si no lo está (o falla), a la tabla `StoredFile` de la base. Al servirlo, si la
 *   instancia no lo tiene en `/tmp`, se baja de donde esté (queda cacheado mientras viva).
 *   Si no se pudo guardar en ningún lado, la subida falla: nunca se da por guardado algo que se va a perder.
 *
 * La clave (en Blob y en la base) es la ruta relativa a la raíz (`pet-photos/<clinicId>/<uuid>.webp`, `attachments/<clinicId>/<uuid>.pdf`).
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
import type { PrismaClient } from "@prisma/client";

type FileDb = Pick<PrismaClient, "storedFile">;

/** Blob conectado: con token de lectura/escritura o, en los stores nuevos, con `BLOB_STORE_ID` + OIDC. */
export const blobEnabled = () => !!(process.env.BLOB_READ_WRITE_TOKEN || process.env.BLOB_STORE_ID);
/** El disco no persiste (Vercel): hace falta una copia afuera. */
const needsCopy = () => !!process.env.VERCEL;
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

/** Copia a Blob o a la base un archivo ya escrito en disco (no hace nada en local sin Blob). */
export async function mirrorUpload(db: FileDb, root: string, full: string, contentType: string) {
  if (!blobEnabled() && !needsCopy()) return;
  const key = keyOf(root, full);
  const bytes = await readFile(full);
  if (blobEnabled()) {
    try {
      const { put } = await import("@vercel/blob");
      await put(key, bytes, { access: access(), addRandomSuffix: false, allowOverwrite: true, contentType });
      return;
    } catch (e) {
      console.error("[file-mirror] Falló Vercel Blob; se guarda en la base", e);
    }
  }
  const data = { contentType, bytes: new Uint8Array(bytes) };
  // La clave es <carpeta>/<clinicId>/<archivo>
  await db.storedFile.upsert({ where: { key }, create: { key, clinicId: key.split("/")[1], ...data }, update: data });
}

/** Borra la copia en Blob y en la base (silencioso: si no estaba, no pasa nada). */
export async function mirrorDelete(db: FileDb, root: string, full: string) {
  if (!blobEnabled() && !needsCopy()) return;
  const key = keyOf(root, full);
  await db.storedFile.deleteMany({ where: { key } }).catch(() => {});
  if (!blobEnabled()) return;
  const { del } = await import("@vercel/blob");
  await del(key).catch(() => {});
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

async function openCopy(db: FileDb, key: string): Promise<Readable | null> {
  if (blobEnabled()) {
    const { get } = await import("@vercel/blob");
    const res = await get(key, { access: access() }).catch(() => null);
    if (res?.stream) return Readable.fromWeb(res.stream as unknown as WebReadableStream);
  }
  const row = await db.storedFile.findUnique({ where: { key }, select: { bytes: true } });
  return row && Readable.from([Buffer.from(row.bytes)]);
}

/** Garantiza que el archivo esté en el disco local; si falta, lo baja de Blob o de la base. `false` si no está en ningún lado. */
export async function ensureLocalFile(db: FileDb, root: string, full: string): Promise<boolean> {
  try {
    await stat(full);
    return true;
  } catch {
    /* no está en disco */
  }
  if (!blobEnabled() && !needsCopy()) return false;
  const source = await openCopy(db, keyOf(root, full));
  if (!source) return false;
  await mkdir(path.dirname(full), { recursive: true });
  const tmp = `${full}.${randomUUID()}.dl`;
  try {
    await pipeline(source, createWriteStream(tmp));
    await rename(tmp, full);
  } catch (e) {
    await rm(tmp, { force: true });
    throw e;
  }
  return true;
}

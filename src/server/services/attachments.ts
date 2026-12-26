import { randomUUID } from "node:crypto";
import { mkdir, open, rename, rm, writeFile } from "node:fs/promises";
import type { FileHandle } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import type { PrismaClient } from "@prisma/client";
import { ATTACHMENTS_PER_EVENT_MAX, ATTACHMENT_KIND_LABEL, ATTACHMENT_MAX_BYTES, type AttachmentKind } from "@/lib/constants";
import { detectFileType, formatBytes, sanitizeFileName, type DetectedFile } from "@/lib/file-type";
import { DomainError } from "./events";
import { defaultStorageRoot, mirrorDelete, mirrorUpload } from "../file-mirror";

/** Máximo absoluto: el límite más alto de cualquier tipo (sirve para cortar rápido por Content-Length). */
export const ATTACHMENT_ABSOLUTE_MAX = Math.max(...Object.values(ATTACHMENT_MAX_BYTES));
const SEGMENT = /^[a-z0-9]+$/i;
const STORAGE_KEY = /^[0-9a-f-]{36}\.[a-z0-9]{2,5}$/;
const HEAD_BYTES = 1024;

export function attachmentStorageRoot() {
  return process.env.ATTACHMENT_STORAGE_DIR ?? defaultStorageRoot();
}
const storageRoot = attachmentStorageRoot;

/** Ruta en disco de un adjunto (o su miniatura), o null si el par no es válido (traversal, absolutos, etc.). */
export function resolveAttachmentPath(clinicId: string, storageKey: string, thumb = false): string | null {
  if (!SEGMENT.test(clinicId) || !STORAGE_KEY.test(storageKey)) return null;
  const file = thumb ? storageKey.replace(/\.[a-z0-9]+$/, ".thumb.webp") : storageKey;
  const base = path.resolve(storageRoot(), "attachments");
  const full = path.resolve(base, clinicId, file);
  if (!full.startsWith(base + path.sep)) return null;
  return full;
}

async function rmQuiet(p: string | null) {
  if (p) await rm(p, { force: true });
}

/** Borra el archivo local y su copia persistente. */
async function removeStored(db: PrismaClient, p: string | null) {
  if (!p) return;
  await rm(p, { force: true });
  await mirrorDelete(db, storageRoot(), p);
}

export async function removeAttachmentFiles(db: PrismaClient, clinicId: string, att: { kind: string; storageKey: string }) {
  await removeStored(db, resolveAttachmentPath(clinicId, att.storageKey));
  if (att.kind === "IMAGE") await removeStored(db, resolveAttachmentPath(clinicId, att.storageKey, true));
}

export interface SaveAttachmentArgs {
  clinicId: string;
  eventId: string;
  staffUserId?: string | null;
  fileName: string;
  declaredType?: string;
  body: ReadableStream<Uint8Array>;
  /** Content-Length si vino: permite rechazar sin leer. */
  contentLength?: number | null;
}

/**
 * Guarda un adjunto leyendo el cuerpo en streaming (no carga archivos de 100 MB en memoria):
 *  1. verifica que la atención sea de la clínica;
 *  2. detecta el tipo real por los primeros bytes y aplica el límite de ese tipo mientras escribe;
 *  3. imágenes: se recodifican a WebP (sin EXIF) + miniatura; el resto se guarda tal cual.
 */
export async function saveAttachmentFromStream(db: PrismaClient, args: SaveAttachmentArgs) {
  const { clinicId, eventId, body } = args;
  const event = await db.event.findFirst({ where: { id: eventId, clinicId }, select: { id: true, petId: true } });
  if (!event) throw new DomainError("La atención no existe.");
  if ((await db.eventAttachment.count({ where: { eventId } })) >= ATTACHMENTS_PER_EVENT_MAX) {
    throw new DomainError(`Cada atención admite hasta ${ATTACHMENTS_PER_EVENT_MAX} adjuntos.`);
  }
  if (args.contentLength != null && args.contentLength > ATTACHMENT_ABSOLUTE_MAX) {
    throw new DomainError("El archivo es demasiado pesado.");
  }
  const fileName = sanitizeFileName(args.fileName);

  const id = randomUUID();
  const dir = path.dirname(resolveAttachmentPath(clinicId, `${id}.bin`) ?? "");
  if (!dir || dir === ".") throw new DomainError("No se pudo guardar el archivo.");
  await mkdir(dir, { recursive: true });
  const tmp = path.join(dir, `${id}.part`);

  const reader = body.getReader();
  const st: { fh: FileHandle | null; detected: DetectedFile | null; limit: number; size: number } = { fh: null, detected: null, limit: 0, size: 0 };
  let head = Buffer.alloc(0);

  const startFile = async () => {
    const d = detectFileType(head, fileName, args.declaredType ?? "");
    if (!d) throw new DomainError("Ese tipo de archivo no está permitido. Subí imágenes, PDF, documentos, audio o video.");
    st.detected = d;
    st.limit = ATTACHMENT_MAX_BYTES[d.kind];
    if (args.contentLength != null && args.contentLength > st.limit) throw tooBig(d.kind);
    st.size = head.length;
    if (st.size > st.limit) throw tooBig(d.kind);
    st.fh = await open(tmp, "w");
    await st.fh.write(head);
  };

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      const chunk = Buffer.from(value.buffer, value.byteOffset, value.byteLength);
      if (!st.fh) {
        head = Buffer.concat([head, chunk]);
        if (head.length >= HEAD_BYTES) await startFile();
      } else {
        st.size += chunk.length;
        if (st.size > st.limit) throw tooBig((st.detected as DetectedFile).kind);
        await st.fh.write(chunk);
      }
    }
    if (!st.fh) {
      if (head.length === 0) throw new DomainError("El archivo está vacío.");
      await startFile();
    }
    await (st.fh as unknown as FileHandle).close();
    st.fh = null;

    const kind = st.detected as DetectedFile;
    const size = st.size;
    let storageKey: string;
    let mimeType = kind.mime;
    let sizeBytes = size;
    if (kind.kind === "IMAGE") {
      storageKey = `${id}.webp`;
      try {
        const img = sharp(tmp, { limitInputPixels: 120_000_000 }).rotate();
        const out = await img.clone().resize(2400, 2400, { fit: "inside", withoutEnlargement: true }).webp({ quality: 84 }).toBuffer();
        const thumb = await img.clone().resize(480, 480, { fit: "cover", position: sharp.strategy.attention }).webp({ quality: 74 }).toBuffer();
        await writeFile(resolveAttachmentPath(clinicId, storageKey)!, out);
        await writeFile(resolveAttachmentPath(clinicId, storageKey, true)!, thumb);
        await mirrorUpload(db, storageRoot(), resolveAttachmentPath(clinicId, storageKey)!, "image/webp");
        await mirrorUpload(db, storageRoot(), resolveAttachmentPath(clinicId, storageKey, true)!, "image/webp");
        mimeType = "image/webp";
        sizeBytes = out.length;
      } catch {
        await removeAttachmentFiles(db, clinicId, { kind: "IMAGE", storageKey });
        throw new DomainError("No pudimos leer la imagen. Probá con otra foto.");
      }
      await rmQuiet(tmp);
    } else {
      storageKey = `${id}.${kind.ext}`;
      await rename(tmp, resolveAttachmentPath(clinicId, storageKey)!);
      await mirrorUpload(db, storageRoot(), resolveAttachmentPath(clinicId, storageKey)!, kind.mime);
    }

    try {
      return await db.eventAttachment.create({
        data: {
          clinicId,
          eventId: event.id,
          petId: event.petId,
          kind: kind.kind,
          fileName: kind.kind === "IMAGE" ? imageName(fileName) : fileName,
          mimeType,
          sizeBytes,
          storageKey,
          createdById: args.staffUserId ?? null,
        },
      });
    } catch (e) {
      await removeAttachmentFiles(db, clinicId, { kind: kind.kind, storageKey });
      throw e;
    }
  } catch (e) {
    try {
      await reader.cancel();
    } catch {
      /* el stream ya estaba cerrado */
    }
    if (st.fh) await (st.fh as FileHandle).close().catch(() => {});
    await rmQuiet(tmp);
    throw e;
  }
}

/** Las imágenes se guardan como WebP: el nombre mostrado conserva la base original con la extensión nueva. */
function imageName(name: string) {
  return name.replace(/\.[a-z0-9]{1,5}$/i, "") + ".webp";
}

function tooBig(kind: AttachmentKind) {
  return new DomainError(`${ATTACHMENT_KIND_LABEL[kind]}: el archivo supera el máximo de ${formatBytes(ATTACHMENT_MAX_BYTES[kind])}.`);
}

/** Atajo para tests y usos con el archivo ya en memoria. */
export function saveAttachmentBytes(db: PrismaClient, args: Omit<SaveAttachmentArgs, "body" | "contentLength"> & { bytes: Buffer }) {
  const { bytes, ...rest } = args;
  const body = new ReadableStream<Uint8Array>({
    start(c) {
      const step = 256 * 1024;
      for (let i = 0; i < bytes.length; i += step) c.enqueue(new Uint8Array(bytes.subarray(i, i + step)));
      c.close();
    },
  });
  return saveAttachmentFromStream(db, { ...rest, body });
}

export async function deleteAttachment(db: PrismaClient, clinicId: string, id: string) {
  const att = await db.eventAttachment.findFirst({ where: { id, clinicId } });
  if (!att) throw new DomainError("El adjunto no existe.");
  await db.eventAttachment.delete({ where: { id } });
  await removeAttachmentFiles(db, clinicId, att);
  return att;
}

/** Adjunto + ruta, solo si pertenece a la clínica indicada (autoriza el route handler que sirve el archivo). */
export async function getAttachmentForClinic(db: PrismaClient, clinicId: string, id: string) {
  const att = await db.eventAttachment.findFirst({ where: { id, clinicId } });
  if (!att) return null;
  return att;
}

import { randomUUID } from "node:crypto";
import { mkdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import type { PrismaClient } from "@prisma/client";
import { DomainError } from "./events";
import { defaultStorageRoot, mirrorDelete, mirrorUpload } from "../file-mirror";

export const PET_PHOTO_MAX_BYTES = 8 * 1024 * 1024;
export const PET_PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;
const URL_PREFIX = "/media/pets/";
const SEGMENT = /^[a-z0-9]+$/i;
const FILE_NAME = /^[0-9a-f-]{36}\.webp$/;

/** Raíz del almacenamiento; configurable para tests. */
export function petPhotoStorageRoot() {
  return process.env.PHOTO_STORAGE_DIR ?? defaultStorageRoot();
}
const storageRoot = petPhotoStorageRoot;

/** Ruta en disco de `<clinicId>/<uuid>.webp`, o null si el par no es válido (traversal, absolutos, etc.). */
export function resolvePetPhotoPath(clinicId: string, file: string): string | null {
  if (!SEGMENT.test(clinicId) || !FILE_NAME.test(file)) return null;
  const base = path.resolve(storageRoot(), "pet-photos");
  const full = path.resolve(base, clinicId, file);
  if (!full.startsWith(base + path.sep)) return null;
  return full;
}

/** Ruta en disco para una URL `/media/pets/<clinicId>/<uuid>.webp`; null si no es una URL subida válida. */
export function resolvePetPhotoFile(url: string | null | undefined): string | null {
  if (!url || !url.startsWith(URL_PREFIX)) return null;
  const rest = url.slice(URL_PREFIX.length);
  if (!/^[a-z0-9]+\/[0-9a-f-]{36}\.webp$/i.test(rest)) return null;
  const [clinicId, file] = rest.split("/");
  return resolvePetPhotoPath(clinicId, file);
}

/** Borra el archivo de una foto subida y su copia (no hace nada con las fotos de la demo). */
export async function removePetPhotoFile(db: PrismaClient, url: string | null | undefined) {
  const p = resolvePetPhotoFile(url);
  if (!p) return;
  await rm(p, { force: true });
  await mirrorDelete(db, storageRoot(), p);
}

export async function savePetPhoto(
  db: PrismaClient,
  clinicId: string,
  petId: string,
  file: { bytes: Buffer; type: string },
) {
  const pet = await db.pet.findFirst({ where: { id: petId, clinicId } });
  if (!pet) throw new DomainError("La mascota no existe.");
  if (!(PET_PHOTO_TYPES as readonly string[]).includes(file.type)) {
    throw new DomainError("Subí una imagen JPG, PNG o WebP.");
  }
  if (file.bytes.length === 0) throw new DomainError("La imagen está vacía.");
  if (file.bytes.length > PET_PHOTO_MAX_BYTES) throw new DomainError("La imagen pesa más de 8 MB. Probá con otra.");

  let out: Buffer;
  try {
    out = await sharp(file.bytes)
      .rotate()
      .resize(1000, 1000, { fit: "cover", position: sharp.strategy.attention })
      .webp({ quality: 82 })
      .toBuffer();
  } catch {
    throw new DomainError("No pudimos leer la imagen. Probá con otra foto.");
  }

  const name = `${randomUUID()}.webp`;
  const full = resolvePetPhotoPath(clinicId, name);
  if (!full) throw new DomainError("No se pudo guardar la foto.");
  await mkdir(path.dirname(full), { recursive: true });
  await writeFile(full, out);

  const photoUrl = `${URL_PREFIX}${clinicId}/${name}`;
  try {
    await mirrorUpload(db, storageRoot(), full, "image/webp");
    await db.pet.update({ where: { id: petId }, data: { photoUrl } });
  } catch (e) {
    await rm(full, { force: true });
    await mirrorDelete(db, storageRoot(), full);
    throw e;
  }
  await removePetPhotoFile(db, pet.photoUrl);
  return { photoUrl };
}

export async function removePetPhoto(db: PrismaClient, clinicId: string, petId: string) {
  const pet = await db.pet.findFirst({ where: { id: petId, clinicId } });
  if (!pet) throw new DomainError("La mascota no existe.");
  await db.pet.update({ where: { id: petId }, data: { photoUrl: null } });
  await removePetPhotoFile(db, pet.photoUrl);
}

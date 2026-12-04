import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { existsSync } from "node:fs";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import sharp from "sharp";
import type { PrismaClient } from "@prisma/client";
import { createTestDb, seedClinic } from "./test-utils";
import { DomainError } from "./events";
import { removePetPhoto, resolvePetPhotoFile, resolvePetPhotoPath, savePetPhoto } from "./pet-photos";

let db: PrismaClient;
let dir: string;
beforeAll(async () => {
  db = createTestDb();
  dir = await mkdtemp(path.join(os.tmpdir(), "huella-photos-"));
  process.env.PHOTO_STORAGE_DIR = dir;
});
afterAll(async () => {
  await db.$disconnect();
  delete process.env.PHOTO_STORAGE_DIR;
  await rm(dir, { recursive: true, force: true });
});

async function jpeg(w = 300, h = 200) {
  return sharp({ create: { width: w, height: h, channels: 3, background: "#c80" } }).jpeg().toBuffer();
}

describe("fotos de mascotas", () => {
  it("guarda como WebP 1000x1000 y reemplaza borrando el archivo anterior", async () => {
    const { clinic, pet } = await seedClinic(db);
    const first = await savePetPhoto(db, clinic.id, pet.id, { bytes: await jpeg(), type: "image/jpeg" });
    expect(first.photoUrl).toMatch(new RegExp(`^/media/pets/${clinic.id}/[0-9a-f-]{36}\\.webp$`));
    const p1 = resolvePetPhotoFile(first.photoUrl)!;
    expect(existsSync(p1)).toBe(true);
    const meta = await sharp(await readFile(p1)).metadata();
    expect([meta.format, meta.width, meta.height]).toEqual(["webp", 1000, 1000]);

    const second = await savePetPhoto(db, clinic.id, pet.id, { bytes: await jpeg(), type: "image/jpeg" });
    expect(second.photoUrl).not.toBe(first.photoUrl);
    expect(existsSync(p1)).toBe(false);
    expect(existsSync(resolvePetPhotoFile(second.photoUrl)!)).toBe(true);
    expect((await db.pet.findUniqueOrThrow({ where: { id: pet.id } })).photoUrl).toBe(second.photoUrl);
  });

  it("no toca fotos sembradas (/images/...)", async () => {
    const { clinic, pet } = await seedClinic(db);
    await db.pet.update({ where: { id: pet.id }, data: { photoUrl: "/images/pets/bruno.webp" } });
    const res = await savePetPhoto(db, clinic.id, pet.id, { bytes: await jpeg(), type: "image/jpeg" });
    expect(res.photoUrl.startsWith("/media/pets/")).toBe(true);
    await removePetPhoto(db, clinic.id, pet.id);
    expect((await db.pet.findUniqueOrThrow({ where: { id: pet.id } })).photoUrl).toBeNull();
  });

  it("rechaza una mascota de otra clínica", async () => {
    const a = await seedClinic(db);
    const b = await seedClinic(db);
    await expect(savePetPhoto(db, b.clinic.id, a.pet.id, { bytes: await jpeg(), type: "image/jpeg" })).rejects.toBeInstanceOf(DomainError);
    await expect(removePetPhoto(db, b.clinic.id, a.pet.id)).rejects.toBeInstanceOf(DomainError);
  });

  it("rechaza tipos no permitidos, vacíos, enormes y archivos que no son imagen", async () => {
    const { clinic, pet } = await seedClinic(db);
    await expect(savePetPhoto(db, clinic.id, pet.id, { bytes: await jpeg(), type: "image/gif" })).rejects.toThrow(/JPG, PNG o WebP/);
    await expect(savePetPhoto(db, clinic.id, pet.id, { bytes: Buffer.alloc(9 * 1024 * 1024), type: "image/jpeg" })).rejects.toThrow(/8 MB/);
    await expect(savePetPhoto(db, clinic.id, pet.id, { bytes: Buffer.from("no soy una imagen"), type: "image/png" })).rejects.toBeInstanceOf(DomainError);
  });

  it("rechaza traversal y nombres fuera del patrón", () => {
    const uuid = "123e4567-e89b-12d3-a456-426614174000";
    expect(resolvePetPhotoFile(`/media/pets/abc123/${uuid}.webp`)).not.toBeNull();
    for (const bad of [
      `/media/pets/../${uuid}.webp`,
      `/media/pets/abc/../${uuid}.webp`,
      `/media/pets/abc/..%2F${uuid}.webp`,
      `/media/pets//etc/passwd`,
      `/media/pets/abc/${uuid}.png`,
      `/images/pets/bruno.webp`,
      `/media/pets/abc/${uuid}.webp/../x`,
      "https://x.com/a.webp",
    ]) expect(resolvePetPhotoFile(bad)).toBeNull();
    expect(resolvePetPhotoPath("..", `${uuid}.webp`)).toBeNull();
    expect(resolvePetPhotoPath("abc", `../${uuid}.webp`)).toBeNull();
    expect(resolvePetPhotoPath("C:", `${uuid}.webp`)).toBeNull();
  });

  it("quitar borra el archivo y limpia photoUrl", async () => {
    const { clinic, pet } = await seedClinic(db);
    const { photoUrl } = await savePetPhoto(db, clinic.id, pet.id, { bytes: await jpeg(), type: "image/jpeg" });
    const file = resolvePetPhotoFile(photoUrl)!;
    await removePetPhoto(db, clinic.id, pet.id);
    expect(existsSync(file)).toBe(false);
    expect((await db.pet.findUniqueOrThrow({ where: { id: pet.id } })).photoUrl).toBeNull();
  });
});

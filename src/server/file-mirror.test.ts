import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { existsSync } from "node:fs";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import sharp from "sharp";
import type { PrismaClient } from "@prisma/client";
import { blobEnabled, ensureLocalFile } from "./file-mirror";
import { deleteAttachment, resolveAttachmentPath, saveAttachmentBytes } from "./services/attachments";
import { deletePet } from "./services/pets";
import { removePetPhoto, resolvePetPhotoFile, savePetPhoto } from "./services/pet-photos";
import { createTestDb, seedClinic } from "./services/test-utils";

const blob = vi.hoisted(() => ({ put: vi.fn(), get: vi.fn(), del: vi.fn(), list: vi.fn() }));
vi.mock("@vercel/blob", () => blob);

let db: PrismaClient;
let dir: string;
let photo: Buffer;

beforeAll(async () => {
  db = createTestDb();
  photo = await sharp({ create: { width: 300, height: 200, channels: 3, background: "#c80" } }).jpeg().toBuffer();
});
afterAll(() => db.$disconnect());

beforeEach(async () => {
  dir = await mkdtemp(path.join(os.tmpdir(), "huella-mirror-"));
  vi.stubEnv("PHOTO_STORAGE_DIR", dir);
  vi.stubEnv("ATTACHMENT_STORAGE_DIR", dir);
  vi.stubEnv("VERCEL", "1");
  vi.stubEnv("BLOB_READ_WRITE_TOKEN", "");
  vi.stubEnv("BLOB_STORE_ID", "");
  vi.resetAllMocks();
  blob.del.mockResolvedValue(undefined);
});
afterEach(async () => {
  vi.unstubAllEnvs();
  await rm(dir, { recursive: true, force: true });
});

/** Otra instancia de Vercel: arranca con el disco vacío. */
const newInstance = () => rm(dir, { recursive: true, force: true });
const save = (clinicId: string, petId: string) => savePetPhoto(db, clinicId, petId, { bytes: photo, type: "image/jpeg" });
const copies = (clinicId: string) => db.storedFile.count({ where: { clinicId } });

describe("archivos subidos en Vercel", () => {
  it("sin Blob, la foto sobrevive a que se pierda el disco", async () => {
    const { clinic, pet } = await seedClinic(db);
    const file = resolvePetPhotoFile((await save(clinic.id, pet.id)).photoUrl)!;
    const original = await readFile(file);
    await newInstance();
    expect(existsSync(file)).toBe(false);
    expect(await ensureLocalFile(db, dir, file)).toBe(true);
    expect((await readFile(file)).equals(original)).toBe(true);
  });

  it("al reemplazar, quitar o borrar la mascota no quedan copias viejas", async () => {
    const { clinic, pet } = await seedClinic(db);
    await save(clinic.id, pet.id);
    await save(clinic.id, pet.id);
    expect(await copies(clinic.id)).toBe(1);
    await removePetPhoto(db, clinic.id, pet.id);
    expect(await copies(clinic.id)).toBe(0);
    await save(clinic.id, pet.id);
    await deletePet(db, clinic.id, pet.id);
    expect(await copies(clinic.id)).toBe(0);
  });

  it("los adjuntos de la historia clínica también persisten", async () => {
    const { clinic, pet, consult } = await seedClinic(db);
    const event = await db.event.create({ data: { clinicId: clinic.id, petId: pet.id, eventTypeId: consult.id, date: new Date() } });
    const att = await saveAttachmentBytes(db, { clinicId: clinic.id, eventId: event.id, fileName: "placa.jpg", bytes: photo });
    await newInstance();
    expect(await ensureLocalFile(db, dir, resolveAttachmentPath(clinic.id, att.storageKey)!)).toBe(true);
    expect(await ensureLocalFile(db, dir, resolveAttachmentPath(clinic.id, att.storageKey, true)!)).toBe(true);
    await deleteAttachment(db, clinic.id, att.id);
    expect(await copies(clinic.id)).toBe(0);
  });

  it("reconoce los stores de Blob nuevos (BLOB_STORE_ID, sin token) y no duplica en la base", async () => {
    vi.stubEnv("BLOB_STORE_ID", "store_test");
    expect(blobEnabled()).toBe(true);
    const { clinic, pet } = await seedClinic(db);
    await save(clinic.id, pet.id);
    expect(blob.put).toHaveBeenCalledOnce();
    expect(await copies(clinic.id)).toBe(0);
  });

  it("si Blob falla, la foto queda en la base y se puede leer", async () => {
    vi.stubEnv("BLOB_READ_WRITE_TOKEN", "token-de-test");
    blob.put.mockRejectedValue(new Error("Blob caído"));
    blob.get.mockResolvedValue(null);
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const { clinic, pet } = await seedClinic(db);
    const file = resolvePetPhotoFile((await save(clinic.id, pet.id)).photoUrl)!;
    expect(log).toHaveBeenCalled();
    await newInstance();
    expect(await ensureLocalFile(db, dir, file)).toBe(true);
  });

  it("si no se pudo guardar en ningún lado, la subida falla y la foto anterior queda", async () => {
    const { clinic, pet } = await seedClinic(db);
    const { photoUrl } = await save(clinic.id, pet.id);
    const broken = new Proxy(db, {
      get: (t, k) => (k === "storedFile" ? { upsert: () => Promise.reject(new Error("sin base")), deleteMany: async () => ({ count: 0 }) } : Reflect.get(t, k)),
    });
    await expect(savePetPhoto(broken, clinic.id, pet.id, { bytes: photo, type: "image/jpeg" })).rejects.toThrow("sin base");
    expect((await db.pet.findUniqueOrThrow({ where: { id: pet.id } })).photoUrl).toBe(photoUrl);
    expect(existsSync(resolvePetPhotoFile(photoUrl)!)).toBe(true);
  });
});

describe("archivos subidos en local", () => {
  it("no copia nada a la base", async () => {
    vi.stubEnv("VERCEL", "");
    const { clinic, pet } = await seedClinic(db);
    await save(clinic.id, pet.id);
    expect(await copies(clinic.id)).toBe(0);
  });
});

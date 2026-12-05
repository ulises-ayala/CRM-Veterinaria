import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { existsSync } from "node:fs";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import sharp from "sharp";
import type { PrismaClient } from "@prisma/client";
import { createTestDb, seedClinic } from "./test-utils";
import { createEvent, DomainError } from "./events";
import { deleteAttachment, getAttachmentForClinic, resolveAttachmentPath, saveAttachmentBytes } from "./attachments";
import { deletePet } from "./pets";
import { parseDateInput } from "@/lib/dates";

let db: PrismaClient;
let dir: string;
beforeAll(async () => {
  db = createTestDb();
  dir = await mkdtemp(path.join(os.tmpdir(), "huella-att-"));
  process.env.ATTACHMENT_STORAGE_DIR = dir;
});
afterAll(async () => {
  await db.$disconnect();
  delete process.env.ATTACHMENT_STORAGE_DIR;
  await rm(dir, { recursive: true, force: true });
});

const jpeg = (w = 640, h = 480) => sharp({ create: { width: w, height: h, channels: 3, background: "#c80" } }).jpeg().toBuffer();
const pdf = () => Buffer.from("%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n");

async function setup() {
  const s = await seedClinic(db);
  const { event } = await createEvent(db, { clinicId: s.clinic.id, petId: s.pet.id, eventTypeId: s.consult.id, date: parseDateInput("2026-12-01")! });
  return { ...s, event };
}

describe("adjuntos de la historia clínica", () => {
  it("imagen: se recodifica a WebP sin EXIF, se crea miniatura y el registro queda en la clínica", async () => {
    const { clinic, event, pet } = await setup();
    const att = await saveAttachmentBytes(db, { clinicId: clinic.id, eventId: event.id, fileName: "Foto oído.JPG", declaredType: "image/jpeg", bytes: await jpeg() });
    expect(att).toMatchObject({ kind: "IMAGE", mimeType: "image/webp", petId: pet.id, clinicId: clinic.id, fileName: "Foto oído.webp" });
    const main = resolveAttachmentPath(clinic.id, att.storageKey)!;
    const thumb = resolveAttachmentPath(clinic.id, att.storageKey, true)!;
    expect((await sharp(await readFile(main)).metadata()).format).toBe("webp");
    const t = await sharp(await readFile(thumb)).metadata();
    expect([t.format, t.width, t.height]).toEqual(["webp", 480, 480]);
    expect(main.startsWith(path.join(dir, "attachments", clinic.id))).toBe(true);
  });

  it("PDF: se guarda tal cual con el tipo detectado, aunque el navegador diga otra cosa", async () => {
    const { clinic, event } = await setup();
    const att = await saveAttachmentBytes(db, { clinicId: clinic.id, eventId: event.id, fileName: "hemograma", declaredType: "application/octet-stream", bytes: pdf() });
    expect(att).toMatchObject({ kind: "DOCUMENT", mimeType: "application/pdf", fileName: "hemograma" });
    expect(att.storageKey).toMatch(/^[0-9a-f-]{36}\.pdf$/);
    expect(existsSync(resolveAttachmentPath(clinic.id, att.storageKey)!)).toBe(true);
  });

  it("rechaza archivos cuyo contenido no es lo que dice el nombre o el tipo", async () => {
    const { clinic, event } = await setup();
    const exe = Buffer.concat([Buffer.from("MZ"), Buffer.alloc(2000)]);
    await expect(saveAttachmentBytes(db, { clinicId: clinic.id, eventId: event.id, fileName: "informe.pdf", declaredType: "application/pdf", bytes: exe })).rejects.toThrow(/no está permitido/);
    await expect(saveAttachmentBytes(db, { clinicId: clinic.id, eventId: event.id, fileName: "x.png", declaredType: "image/png", bytes: Buffer.from("<svg onload=alert(1)>") })).rejects.toBeInstanceOf(DomainError);
    await expect(saveAttachmentBytes(db, { clinicId: clinic.id, eventId: event.id, fileName: "vacio.pdf", bytes: Buffer.alloc(0) })).rejects.toThrow(/vacío/);
    expect(await db.eventAttachment.count({ where: { eventId: event.id } })).toBe(0);
  });

  it("imagen corrupta con cabecera válida: error claro y no deja archivos", async () => {
    const { clinic, event } = await setup();
    const broken = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(500, 1)]);
    await expect(saveAttachmentBytes(db, { clinicId: clinic.id, eventId: event.id, fileName: "rota.jpg", bytes: broken })).rejects.toThrow(/No pudimos leer la imagen/);
    expect(await db.eventAttachment.count({ where: { eventId: event.id } })).toBe(0);
  });

  it("aplica el límite por tipo mientras escribe y borra lo parcial", async () => {
    const { clinic, event } = await setup();
    const big = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(15 * 1024 * 1024 + 10, 7)]);
    await expect(saveAttachmentBytes(db, { clinicId: clinic.id, eventId: event.id, fileName: "enorme.jpg", bytes: big })).rejects.toThrow(/máximo de 15 MB/);
    const bigPdf = Buffer.concat([Buffer.from("%PDF-1.4\n"), Buffer.alloc(20 * 1024 * 1024 + 10, 32)]);
    await expect(saveAttachmentBytes(db, { clinicId: clinic.id, eventId: event.id, fileName: "enorme.pdf", bytes: bigPdf })).rejects.toThrow(/máximo de 20 MB/);
    // un PDF de 16 MB sí entra (el límite de imagen no le aplica)
    const ok = await saveAttachmentBytes(db, { clinicId: clinic.id, eventId: event.id, fileName: "grande.pdf", bytes: Buffer.concat([Buffer.from("%PDF-1.4\n"), Buffer.alloc(16 * 1024 * 1024, 32)]) });
    expect(ok.sizeBytes).toBeGreaterThan(16 * 1024 * 1024);
    // sin restos .part
    const { readdir } = await import("node:fs/promises");
    const files = await readdir(path.join(dir, "attachments", clinic.id));
    expect(files.some((f) => f.endsWith(".part"))).toBe(false);
  });

  it("respeta Content-Length para cortar sin leer", async () => {
    const { clinic, event } = await setup();
    const { saveAttachmentFromStream } = await import("./attachments");
    await expect(
      saveAttachmentFromStream(db, { clinicId: clinic.id, eventId: event.id, fileName: "a.mp4", body: new ReadableStream(), contentLength: 500 * 1024 * 1024 }),
    ).rejects.toThrow(/demasiado pesado/);
  });

  it("multi-clínica: no se puede adjuntar a una atención ajena ni borrar/leer adjuntos ajenos", async () => {
    const a = await setup();
    const b = await setup();
    await expect(saveAttachmentBytes(db, { clinicId: b.clinic.id, eventId: a.event.id, fileName: "x.pdf", bytes: pdf() })).rejects.toThrow(/no existe/);
    const att = await saveAttachmentBytes(db, { clinicId: a.clinic.id, eventId: a.event.id, fileName: "x.pdf", bytes: pdf() });
    expect(await getAttachmentForClinic(db, b.clinic.id, att.id)).toBeNull();
    expect(await getAttachmentForClinic(db, a.clinic.id, att.id)).not.toBeNull();
    await expect(deleteAttachment(db, b.clinic.id, att.id)).rejects.toThrow(/no existe/);
    expect(existsSync(resolveAttachmentPath(a.clinic.id, att.storageKey)!)).toBe(true);
  });

  it("borrar un adjunto quita el registro y los archivos (incluida la miniatura)", async () => {
    const { clinic, event } = await setup();
    const att = await saveAttachmentBytes(db, { clinicId: clinic.id, eventId: event.id, fileName: "f.jpg", bytes: await jpeg() });
    const main = resolveAttachmentPath(clinic.id, att.storageKey)!;
    const thumb = resolveAttachmentPath(clinic.id, att.storageKey, true)!;
    await deleteAttachment(db, clinic.id, att.id);
    expect(existsSync(main) || existsSync(thumb)).toBe(false);
    expect(await db.eventAttachment.count({ where: { id: att.id } })).toBe(0);
  });

  it("eliminar la mascota limpia sus archivos del disco", async () => {
    const { clinic, event, pet } = await setup();
    const att = await saveAttachmentBytes(db, { clinicId: clinic.id, eventId: event.id, fileName: "x.pdf", bytes: pdf() });
    const file = resolveAttachmentPath(clinic.id, att.storageKey)!;
    await deletePet(db, clinic.id, pet.id);
    expect(existsSync(file)).toBe(false);
    expect(await db.eventAttachment.count({ where: { clinicId: clinic.id } })).toBe(0);
  });

  it("tope de adjuntos por atención", async () => {
    const { clinic, event } = await setup();
    await db.eventAttachment.createMany({
      data: Array.from({ length: 20 }, (_, i) => ({ clinicId: clinic.id, eventId: event.id, petId: event.petId, kind: "DOCUMENT", fileName: `${i}.pdf`, mimeType: "application/pdf", sizeBytes: 1, storageKey: `${i}` })),
    });
    await expect(saveAttachmentBytes(db, { clinicId: clinic.id, eventId: event.id, fileName: "x.pdf", bytes: pdf() })).rejects.toThrow(/hasta 20/);
  });

  it("resolveAttachmentPath rechaza traversal y claves inválidas", () => {
    expect(resolveAttachmentPath("../etc", "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa.pdf")).toBeNull();
    expect(resolveAttachmentPath("abc", "../../secret.pdf")).toBeNull();
    expect(resolveAttachmentPath("abc", "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa.pdf/../x")).toBeNull();
    expect(resolveAttachmentPath("a/b", "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa.pdf")).toBeNull();
    expect(resolveAttachmentPath("abc", "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa.pdf")).not.toBeNull();
  });
});

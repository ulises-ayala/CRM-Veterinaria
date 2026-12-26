/* Datos de demo de la historia clínica completa (Fase 10). Idempotente: se puede correr sobre una base viva
 * sin tocar IDs existentes. Lo usa el seed (base nueva) y sirve para actualizar una base ya sembrada. */
import { randomUUID } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import { CONSENT_TEMPLATES } from "../src/lib/pet-documents";
import { defaultStorageRoot, mirrorUpload } from "../src/server/file-mirror";
import { createConsent, createPrescription } from "../src/server/services/pet-documents";
import path from "node:path";
import type { PrismaClient } from "@prisma/client";
import { addDays, todayDate } from "../src/lib/dates";

export const STUDY_TYPES = [
  { name: "Análisis de sangre", color: "#be123c" },
  { name: "Análisis de orina", color: "#a16207" },
  { name: "Ecografía", color: "#0e7490" },
  { name: "Radiografía", color: "#4338ca" },
];

/** PDF mínimo pero válido (una página, texto Helvetica) para los informes de ejemplo. */
function makePdf(lines: string[]): Buffer {
  const esc = (s: string) => s.replace(/[\()]/g, "\$&").normalize("NFD").replace(/\p{M}/gu, "");
  const text = lines.map((l, i) => `BT /F1 ${i === 0 ? 16 : 11} Tf 56 ${780 - i * 22} Td (${esc(l)}) Tj ET`).join("\n");
  const objs = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>",
    `<< /Length ${Buffer.byteLength(text)} >>\nstream\n${text}\nendstream`,
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
  ];
  let out = "%PDF-1.4\n";
  const offsets: number[] = [];
  objs.forEach((o, i) => {
    offsets.push(Buffer.byteLength(out));
    out += `${i + 1} 0 obj\n${o}\nendobj\n`;
  });
  const xref = Buffer.byteLength(out);
  out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n${offsets.map((o) => `${String(o).padStart(10, "0")} 00000 n \n`).join("")}`;
  out += `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return Buffer.from(out, "latin1");
}

export async function applyClinicalDemo(db: PrismaClient, clinicId: string, opts: { staffId?: string | null; storageRoot?: string } = {}) {
  const today = todayDate();
  const day = (n: number) => addDays(today, n);

  // 1. Tipos de estudio
  for (const t of STUDY_TYPES) {
    const exists = await db.eventType.findFirst({ where: { clinicId, name: t.name } });
    if (!exists) await db.eventType.create({ data: { clinicId, name: t.name, category: "STUDY", repeatEveryDays: null, color: t.color } });
  }

  // 2. Segmentos de clientes y derivación
  const segDefs = [
    { name: "VIP", color: "#d97706", emails: ["dueno@demo.vet", "fede.sosa@outlook.com", "flor.molina@yahoo.com.ar"] },
    { name: "Criadero", color: "#7c3aed", emails: ["seba.rodriguez@gmail.com", "ramiro.vega@gmail.com"] },
    { name: "Refugio", color: "#16a34a", emails: ["paula.navarro@gmail.com", "agus.peralta@gmail.com"] },
  ];
  for (const s of segDefs) {
    const seg = (await db.clientSegment.findFirst({ where: { clinicId, name: s.name } })) ?? (await db.clientSegment.create({ data: { clinicId, name: s.name, color: s.color } }));
    for (const email of s.emails) {
      const owner = await db.owner.findFirst({ where: { clinicId, email } });
      if (!owner) continue;
      await db.ownerSegment.upsert({ where: { ownerId_segmentId: { ownerId: owner.id, segmentId: seg.id } }, update: {}, create: { ownerId: owner.id, segmentId: seg.id } });
    }
  }
  await db.owner.updateMany({
    where: { clinicId, email: "seba.rodriguez@gmail.com", referredByName: null },
    data: { referredByName: "Dra. Lorena Quiroga", referredByClinic: "Clínica Veterinaria Del Oeste", referredByPhone: "+54 11 4627-3340", referredByEmail: "lquiroga@veterinariadeloeste.com.ar" },
  });

  // 3. Mascotas adoptadas
  for (const [name, ago] of [["Canela", 900], ["Chispa", 520], ["Dante", 150]] as const) {
    await db.pet.updateMany({ where: { clinicId, name, adopted: false }, data: { adopted: true, adoptedAt: day(-ago) } });
  }

  // 4. Estudios con informe adjunto (PDF de ejemplo) en la historia de dos pacientes
  const root = opts.storageRoot ?? defaultStorageRoot();
  const samples: Array<{ pet: string; type: string; ago: number; notes: string; file: string; lines: string[] }> = [
    {
      pet: "Max", type: "Análisis de sangre", ago: 21, file: "hemograma-completo.pdf",
      notes: "Hemograma y perfil bioquímico por control anual. Valores dentro de los rangos de referencia; leve aumento de ALT, repetir en 60 días.",
      lines: ["Informe de laboratorio - Hemograma completo", "Paciente: Max (Labrador)", "Hematocrito: 44 %   Hemoglobina: 15,1 g/dL", "Leucocitos: 9.800 /uL   Plaquetas: 310.000 /uL", "ALT: 112 U/L (ref. 10-100)   Creatinina: 0,9 mg/dL", "Conclusion: sin hallazgos relevantes."],
    },
    {
      pet: "Luna", type: "Ecografía", ago: 45, file: "ecografia-abdominal.pdf",
      notes: "Ecografía abdominal por control de rutina. Hígado, bazo y riñones de aspecto normal. Vejiga con contenido anecoico.",
      lines: ["Informe ecografico - Abdomen", "Paciente: Luna (Golden Retriever)", "Higado: tamano y ecogenicidad normales", "Rinones: relacion corticomedular conservada", "Vejiga: paredes finas, sin sedimento"],
    },
  ];
  for (const sm of samples) {
    const pet = await db.pet.findFirst({ where: { clinicId, name: sm.pet } });
    const type = await db.eventType.findFirst({ where: { clinicId, name: sm.type } });
    if (!pet || !type) continue;
    if (await db.event.findFirst({ where: { clinicId, petId: pet.id, eventTypeId: type.id } })) continue;
    const ev = await db.event.create({ data: { clinicId, petId: pet.id, eventTypeId: type.id, date: day(-sm.ago), notes: sm.notes, staffUserId: opts.staffId ?? null } });
    const key = `${randomUUID()}.pdf`;
    const dir = path.join(root, "attachments", clinicId);
    mkdirSync(dir, { recursive: true });
    const bytes = makePdf(sm.lines);
    writeFileSync(path.join(dir, key), bytes);
    await mirrorUpload(db, root, path.join(dir, key), "application/pdf");
    await db.eventAttachment.create({
      data: { clinicId, eventId: ev.id, petId: pet.id, kind: "DOCUMENT", fileName: sm.file, mimeType: "application/pdf", sizeBytes: bytes.length, storageKey: key, createdById: opts.staffId ?? null },
    });
  }

  // 5. Una receta y un consentimiento emitidos
  const max = await db.pet.findFirst({ where: { clinicId, name: "Max" }, include: { owners: { orderBy: { isPrimary: "desc" }, take: 1 } } });
  const vet = await db.staffUser.findFirst({ where: { clinicId, role: "VET" } });
  if (max && vet && !(await db.petDocument.findFirst({ where: { clinicId, petId: max.id } }))) {
    const consent = CONSENT_TEMPLATES[0];
    await createPrescription(db, clinicId, {
      petId: max.id, date: day(-21), staffUserId: vet.id, diagnosis: "Otitis externa", notes: "Volver a control en 10 días.",
      items: [{ drug: "Gotas óticas (producto de ejemplo)", quantity: "1 frasco", directions: "4 gotas en cada oído cada 12 horas, durante 10 días. Limpiar antes de aplicar." }],
    });
    await createConsent(db, clinicId, { petId: max.id, date: day(-60), staffUserId: vet.id, ownerId: max.owners[0]?.ownerId ?? null, title: consent.title, body: consent.body });
  }
}

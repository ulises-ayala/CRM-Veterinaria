/* Datos de demo de turnos y sala de espera (Fase 13). Idempotente: cada bloque se saltea si ya existe.
 * - Tipos de servicio de la clínica (vinculados al catálogo cuando hay un servicio parecido) y horario de atención.
 * - Tipo de servicio y profesional para los turnos existentes; turnos de HOY repartidos entre profesionales y áreas
 *   (incluida peluquería); avisos y respuestas de dueños.
 * - Sala de espera de hoy: pacientes en cada estado, una urgencia y mensajes entre mostrador y profesionales.
 * Todo relativo a hoy. Lo usa el seed y sirve para actualizar una base ya sembrada. */
import type { PrismaClient } from "@prisma/client";
import { DEFAULT_BUSINESS_HOURS, serializeBusinessHours } from "../src/lib/business-hours";
import { dayRange, todayDate, zonedInstant } from "../src/lib/dates";
import { ensureDefaultServiceTypes } from "../src/server/services/service-types";

/** Servicio del catálogo que se vincula a cada tipo (por nombre). */
const PRODUCT_FOR: Record<string, string> = {
  "Consulta general": "Consulta general",
  Control: "Control post operatorio",
  Vacunación: "Vacuna séxtuple o quíntuple",
  Cirugía: "Castración canina hasta 15 kg",
  Peluquería: "Baño y corte raza grande",
  Baño: "Baño y corte raza pequeña",
  Ecografía: "Ecografía abdominal",
  "Análisis de laboratorio": "Análisis de sangre completo",
};

function typeForReason(reason: string): string {
  const r = reason.toLowerCase();
  if (/vacun|antirr|plan de vac/.test(r)) return "Vacunación";
  if (/baño|corte|peluquer/.test(r)) return "Peluquería";
  if (/castra|cirug|limpieza dental|preoperatorio/.test(r)) return "Cirugía";
  if (/desparasit/.test(r)) return "Control";
  if (/control|post-vacuna|peso|geri/.test(r)) return "Control";
  return "Consulta general";
}

const min = (n: number) => new Date(Date.now() - n * 60_000);

export async function applyAgendaDemo(db: PrismaClient, clinicId: string, opts: { adminId?: string | null; vetId?: string | null; receptionId?: string | null } = {}) {
  const clinic = await db.clinic.findUniqueOrThrow({ where: { id: clinicId } });
  const tz = clinic.timezone;
  const log = { serviceTypes: 0, assigned: 0, appointments: 0, tickets: 0, messages: 0 };
  const staff = await db.staffUser.findMany({ where: { clinicId }, select: { id: true, role: true } });
  const admin = opts.adminId ?? staff.find((s) => s.role === "ADMIN")?.id ?? null;
  const vet = opts.vetId ?? staff.find((s) => s.role === "VET")?.id ?? admin;
  const reception = opts.receptionId ?? staff.find((s) => s.role === "RECEPTION")?.id ?? admin;

  // 1) Tipos de servicio + vínculo con el catálogo
  log.serviceTypes = await ensureDefaultServiceTypes(db, clinicId);
  const types = await db.serviceType.findMany({ where: { clinicId } });
  const typeId = (name: string) => types.find((t) => t.name === name)?.id ?? null;
  for (const t of types) {
    const want = PRODUCT_FOR[t.name];
    if (!want || t.productId) continue;
    const product = await db.product.findFirst({ where: { clinicId, kind: "SERVICE", name: want } });
    if (product) await db.serviceType.update({ where: { id: t.id }, data: { productId: product.id } });
  }

  // 2) Horario de atención
  if (!clinic.businessHours) await db.clinic.update({ where: { id: clinicId }, data: { businessHours: serializeBusinessHours(DEFAULT_BUSINESS_HOURS) } });

  // 3) Tipo de servicio (y profesional de peluquería) para los turnos que todavía no tienen
  const untyped = await db.appointment.findMany({ where: { clinicId, serviceTypeId: null } });
  for (const a of untyped) {
    const name = typeForReason(a.reason);
    await db.appointment.update({
      where: { id: a.id },
      data: { serviceTypeId: typeId(name), durationMin: a.durationMin, ...(name === "Peluquería" && reception ? { staffUserId: reception } : {}) },
    });
    log.assigned++;
  }

  // 4) Turnos de hoy repartidos entre profesionales y áreas
  const petByName = new Map((await db.pet.findMany({ where: { clinicId }, select: { id: true, name: true } })).map((p) => [p.name, p.id]));
  type Row = [pet: string, h: number, m: number, type: string, status: string, staff: string | null, reason?: string];
  const today: Row[] = [
    ["Nala", 9, 0, "Vacunación", "CONFIRMED", admin, "Vacuna triple felina"],
    ["Rocco", 9, 45, "Radiografía", "CONFIRMED", vet, "Radiografía de cadera"],
    ["Simba", 11, 0, "Consulta general", "SCHEDULED", vet, "Vómitos desde ayer"],
    ["Olivia", 11, 30, "Baño", "SCHEDULED", reception, "Baño antipulgas"],
    ["Lola", 13, 0, "Ecografía", "SCHEDULED", vet, "Ecografía abdominal"],
    ["Zeus", 14, 30, "Peluquería", "CONFIRMED", reception, "Corte de verano"],
    ["Frida", 15, 0, "Cirugía", "SCHEDULED", admin, "Castración"],
    ["Dante", 17, 0, "Control", "SCHEDULED", null, "Control de peso"],
    ["Copito", 17, 30, "Análisis de laboratorio", "SCHEDULED", null, "Análisis de sangre"],
  ];
  for (const [pet, h, m, type, status, staffId, reason] of today) {
    const petId = petByName.get(pet);
    if (!petId) continue;
    const startsAt = zonedInstant(0, h, m, tz);
    const exists = await db.appointment.findFirst({ where: { clinicId, petId, startsAt } });
    if (exists) continue;
    const st = types.find((t) => t.name === type);
    await db.appointment.create({
      data: {
        clinicId, petId, startsAt, status, staffUserId: staffId, serviceTypeId: st?.id ?? null, durationMin: st?.defaultDurationMin ?? 30,
        reason: reason ?? type,
        ...(status === "CONFIRMED" ? { ownerResponse: "CONFIRMED", ownerRespondedAt: min(200) } : {}),
      },
    });
    log.appointments++;
  }

  // 5) Avisos y respuestas de dueños
  const withOwner = async (apptId: string) => {
    const a = await db.appointment.findUnique({ where: { id: apptId }, include: { pet: { include: { owners: { orderBy: { isPrimary: "desc" }, take: 1 } } } } });
    return a && a.pet.owners[0] ? { a, ownerId: a.pet.owners[0].ownerId } : null;
  };
  const toNotify = await db.appointment.findMany({
    where: { clinicId, status: { in: ["CONFIRMED", "SCHEDULED"] }, startsAt: { gte: dayRange(todayDate(tz), tz).start, lt: dayRange(new Date(todayDate(tz).getTime() + 86_400_000), tz).end }, notifications: { none: { channel: "EMAIL" } } },
    take: 6,
    orderBy: { startsAt: "asc" },
  });
  for (const x of toNotify) {
    const info = await withOwner(x.id);
    if (!info) continue;
    await db.notification.create({
      data: { clinicId, ownerId: info.ownerId, appointmentId: x.id, channel: "EMAIL", status: "SENT", sentAt: min(600), body: `Te recordamos el turno de ${info.a.pet.name} en ${clinic.name}. Confirmá o cancelá desde el link del email.` },
    });
  }
  // El dueño de un turno de la semana lo canceló desde el link.
  const cancelled = await db.appointment.findFirst({ where: { clinicId, status: "CANCELLED", ownerResponse: null, startsAt: { gt: new Date() } }, orderBy: { startsAt: "asc" } });
  if (cancelled) await db.appointment.update({ where: { id: cancelled.id }, data: { ownerResponse: "CANCELLED", ownerRespondedAt: min(900) } });
  const tomorrowConfirmed = await db.appointment.findFirst({ where: { clinicId, status: "CONFIRMED", ownerResponse: null, startsAt: { gt: new Date() } }, orderBy: { startsAt: "asc" } });
  if (tomorrowConfirmed) await db.appointment.update({ where: { id: tomorrowConfirmed.id }, data: { ownerResponse: "CONFIRMED", ownerRespondedAt: min(700) } });

  // 6) Sala de espera de hoy (solo si todavía no hay ningún ingreso)
  if ((await db.waitingTicket.count({ where: { clinicId } })) === 0) {
    const pet = (n: string) => petByName.get(n) ?? null;
    const apptOf = async (n: string, h: number, m: number) => {
      const petId = pet(n);
      return petId ? db.appointment.findFirst({ where: { clinicId, petId, startsAt: zonedInstant(0, h, m, tz) } }) : null;
    };
    const ownerOf = async (petId: string) => (await db.petOwner.findFirst({ where: { petId }, orderBy: { isPrimary: "desc" } }))?.ownerId ?? null;
    // Un pendiente de cobro real (comanda) → ese paciente aparece "para cobrar".
    const open = await db.sale.findFirst({ where: { clinicId, status: "OPEN", petId: { not: null } }, orderBy: { createdAt: "asc" } });

    // El paciente "para cobrar" es el de una comanda real si no está ya en la lista; si no, Bruno.
    const taken = new Set(["Canela", "Simba", "Olivia", "Nala", "Rocco", "Zeus", "Mora", "Coco"]);
    const openPet = open?.petId ? (await db.pet.findUnique({ where: { id: open.petId }, select: { name: true } }))?.name : null;
    const payPet = openPet && !taken.has(openPet) ? openPet : "Bruno";

    type T = { pet: string; status: string; area: string; type?: string; appt?: [number, number]; staff?: string | null; arrived: number; called?: number; started?: number; finished?: number; urgent?: boolean; note?: string; by?: string | null };
    const rows: T[] = [
      { pet: "Canela", status: "WAITING", area: "CONSULT", type: "Consulta general", arrived: 6, urgent: true, note: "Se atragantó con un hueso y tose mucho.", by: reception },
      { pet: "Simba", status: "WAITING", area: "CONSULT", type: "Consulta general", appt: [11, 0], arrived: 22, by: reception },
      { pet: "Olivia", status: "WAITING", area: "BATH", type: "Baño", appt: [11, 30], arrived: 12, by: reception },
      { pet: "Nala", status: "CALLED", area: "VACCINATION", type: "Vacunación", appt: [9, 0], staff: admin, arrived: 16, called: 2, by: reception },
      { pet: "Rocco", status: "IN_PROGRESS", area: "IMAGING", type: "Radiografía", appt: [9, 45], staff: vet, arrived: 30, called: 18, started: 9, by: reception },
      { pet: "Zeus", status: "IN_PROGRESS", area: "GROOMING", type: "Peluquería", appt: [14, 30], staff: reception, arrived: 50, called: 38, started: 25, by: reception },
      { pet: payPet, status: "READY_TO_PAY", area: "CONSULT", type: "Consulta general", staff: vet, arrived: 55, called: 48, started: 44, finished: 4, by: reception },
      { pet: "Mora", status: "DONE", area: "CONSULT", type: "Consulta general", appt: [10, 15], staff: vet, arrived: 150, called: 140, started: 135, finished: 105, by: reception },
      { pet: "Coco", status: "LEFT", area: "CONSULT", type: "Consulta general", arrived: 95, finished: 60, note: "No quiso esperar.", by: reception },
    ];
    const created = new Map<string, string>();
    for (const r of rows) {
      const petId = pet(r.pet);
      // Una mascota no puede estar dos veces en la sala.
      if (!petId || created.has(r.pet)) continue;
      const appt = r.appt ? await apptOf(r.pet, r.appt[0], r.appt[1]) : null;
      const t = await db.waitingTicket.create({
        data: {
          clinicId, petId, ownerId: await ownerOf(petId), appointmentId: appt?.id ?? null, serviceTypeId: r.type ? typeId(r.type) : null,
          area: r.area, status: r.status, priority: r.urgent ? "URGENT" : "NORMAL", staffUserId: r.staff ?? null, createdById: r.by ?? null,
          arrivedAt: min(r.arrived), calledAt: r.called != null ? min(r.called) : null, startedAt: r.started != null ? min(r.started) : null, finishedAt: r.finished != null ? min(r.finished) : null,
          note: r.note ?? null,
        },
      });
      created.set(r.pet, t.id);
      log.tickets++;
      if (r.status === "DONE" && appt) await db.appointment.update({ where: { id: appt.id }, data: { status: "DONE" } });
    }
    const say = async (petName: string, author: string | null, body: string, ago: number) => {
      const ticketId = created.get(petName);
      if (!ticketId || !author) return;
      await db.waitingMessage.create({ data: { ticketId, authorId: author, body, createdAt: min(ago) } });
      log.messages++;
    };
    await say("Canela", reception, "Urgencia: se atragantó con un hueso. ¿Paso directo?", 5);
    await say("Canela", vet, "Entra ya, llamalo apenas termine Rocco.", 4);
    await say("Rocco", reception, "El dueño pregunta cuánto falta y si puede pasar a verlo.", 8);
    await say("Rocco", vet, "Cinco minutos más, está sedado. Avisame cuando llegue el pago.", 7);
    await say("Simba", reception, "Llegó con Simba: vomitó dos veces esta mañana y no quiere comer.", 20);
    await say("Nala", reception, "La dueña trajo el carnet de vacunas, ya lo dejé en el escritorio.", 3);
    await say("Zeus", vet, "Cuando termine el corte, que pase un momento: le miro la piel.", 15);
    // Lectura: quien dio el último mensaje ya lo leyó; el resto queda sin leer (se ve el indicador).
    const reads: [string, string | null][] = [["Canela", reception], ["Canela", vet], ["Rocco", reception], ["Rocco", vet], ["Simba", reception], ["Zeus", vet], ["Nala", reception]];
    for (const [p, who] of reads) {
      const ticketId = created.get(p);
      if (ticketId && who) await db.waitingRead.upsert({ where: { ticketId_staffUserId: { ticketId, staffUserId: who } }, create: { ticketId, staffUserId: who, lastReadAt: new Date() }, update: { lastReadAt: new Date() } });
    }
  }
  return log;
}

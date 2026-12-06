import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { PrismaClient } from "@prisma/client";
import {
  callsForScreen,
  changeTicketStatus,
  checkIn,
  listBoard,
  listTicketMessages,
  markTicketRead,
  pendingSaleByPet,
  postTicketMessage,
  unreadMessages,
  waitingCount,
} from "./waiting";
import { DomainError } from "./events";
import { createTestDb, seedClinic, seedStaff } from "./test-utils";

let db: PrismaClient;
beforeAll(() => {
  db = createTestDb();
});
afterAll(async () => {
  await db.$disconnect();
});

async function setup() {
  const base = await seedClinic(db);
  const desk = await seedStaff(db, base.clinic.id, "RECEPTION");
  const vet = await seedStaff(db, base.clinic.id, "VET");
  const pet2 = await db.pet.create({ data: { clinicId: base.clinic.id, name: "Mishi", species: "CAT", sex: "FEMALE" } });
  return { ...base, desk, vet, pet2 };
}

const min = (n: number) => new Date(Date.now() - n * 60_000);

describe("dar ingreso", () => {
  it("sin turno: queda en espera en el área elegida, con el dueño principal", async () => {
    const { clinic, pet, owner, desk } = await setup();
    const t = await checkIn(db, { clinicId: clinic.id, petId: pet.id, area: "GROOMING", createdById: desk.id, note: "  viene con prisa " });
    expect(t).toMatchObject({ status: "WAITING", priority: "NORMAL", area: "GROOMING", ownerId: owner.id, createdById: desk.id, note: "viene con prisa", appointmentId: null });
  });

  it("desde un turno: toma mascota, tipo de servicio y área, y no toca el turno", async () => {
    const { clinic, pet } = await setup();
    const st = await db.serviceType.create({ data: { clinicId: clinic.id, name: "Radiografía", area: "IMAGING", color: "slate" } });
    const appt = await db.appointment.create({ data: { clinicId: clinic.id, petId: pet.id, startsAt: new Date(), reason: "Rx", status: "CONFIRMED", serviceTypeId: st.id, durationMin: 30 } });
    const t = await checkIn(db, { clinicId: clinic.id, petId: "ignorado", appointmentId: appt.id });
    expect(t).toMatchObject({ petId: pet.id, appointmentId: appt.id, serviceTypeId: st.id, area: "IMAGING" });
    const after = await db.appointment.findUniqueOrThrow({ where: { id: appt.id } });
    expect(after.status).toBe("CONFIRMED"); // nada destructivo
    expect(after.updatedAt.getTime()).toBe(appt.updatedAt.getTime());
  });

  it("no se puede dar ingreso dos veces al mismo turno ni a la misma mascota", async () => {
    const { clinic, pet } = await setup();
    const appt = await db.appointment.create({ data: { clinicId: clinic.id, petId: pet.id, startsAt: new Date(), reason: "Control" } });
    await checkIn(db, { clinicId: clinic.id, petId: pet.id, appointmentId: appt.id });
    await expect(checkIn(db, { clinicId: clinic.id, petId: pet.id, appointmentId: appt.id })).rejects.toThrow(/ya tiene el ingreso/);
    await expect(checkIn(db, { clinicId: clinic.id, petId: pet.id })).rejects.toThrow(/ya está en la sala/);
  });

  it("después de terminar o irse puede volver a ingresar", async () => {
    const { clinic, pet, vet } = await setup();
    const t = await checkIn(db, { clinicId: clinic.id, petId: pet.id });
    await changeTicketStatus(db, { clinicId: clinic.id, id: t.id, to: "LEFT", actorId: vet.id });
    await expect(checkIn(db, { clinicId: clinic.id, petId: pet.id })).resolves.toBeTruthy();
  });

  it("rechaza turnos cancelados o ya atendidos, mascotas fallecidas y áreas inventadas", async () => {
    const { clinic, pet, pet2 } = await setup();
    const cancelled = await db.appointment.create({ data: { clinicId: clinic.id, petId: pet.id, startsAt: new Date(), reason: "x", status: "CANCELLED" } });
    const done = await db.appointment.create({ data: { clinicId: clinic.id, petId: pet.id, startsAt: new Date(), reason: "x", status: "DONE" } });
    await expect(checkIn(db, { clinicId: clinic.id, petId: pet.id, appointmentId: cancelled.id })).rejects.toThrow(/cancelado/);
    await expect(checkIn(db, { clinicId: clinic.id, petId: pet.id, appointmentId: done.id })).rejects.toThrow(/ya fue atendido/);
    await db.pet.update({ where: { id: pet2.id }, data: { deceased: true } });
    await expect(checkIn(db, { clinicId: clinic.id, petId: pet2.id })).rejects.toBeInstanceOf(DomainError);
    await expect(checkIn(db, { clinicId: clinic.id, petId: pet.id, area: "NAVE_ESPACIAL" })).rejects.toThrow(/área/);
  });

  it("aislamiento entre clínicas: no se ingresan mascotas, turnos ni servicios ajenos", async () => {
    const a = await setup();
    const b = await setup();
    await expect(checkIn(db, { clinicId: b.clinic.id, petId: a.pet.id })).rejects.toThrow(/no existe/);
    const appt = await db.appointment.create({ data: { clinicId: a.clinic.id, petId: a.pet.id, startsAt: new Date(), reason: "x" } });
    await expect(checkIn(db, { clinicId: b.clinic.id, petId: b.pet.id, appointmentId: appt.id })).rejects.toThrow(/no existe/);
    const st = await db.serviceType.create({ data: { clinicId: a.clinic.id, name: "Ajeno", area: "LAB" } });
    await expect(checkIn(db, { clinicId: b.clinic.id, petId: b.pet.id, serviceTypeId: st.id })).rejects.toThrow(/no existe/);
  });
});

describe("cola y tablero", () => {
  it("los urgentes pasan primero aunque lleguen después; después por orden de llegada", async () => {
    const { clinic, pet, pet2 } = await setup();
    const pet3 = await db.pet.create({ data: { clinicId: clinic.id, name: "Rex", species: "DOG", sex: "MALE" } });
    const first = await checkIn(db, { clinicId: clinic.id, petId: pet.id, now: min(30) });
    const second = await checkIn(db, { clinicId: clinic.id, petId: pet2.id, now: min(10) });
    const urgent = await checkIn(db, { clinicId: clinic.id, petId: pet3.id, priority: "URGENT", now: min(1) });
    const { active } = await listBoard(db, clinic.id, min(24 * 60));
    expect(active.map((t) => t.id)).toEqual([urgent.id, first.id, second.id]);
  });

  it("el tablero separa activos de los que pasaron hoy y solo trae los de la clínica", async () => {
    const a = await setup();
    const b = await setup();
    const t = await checkIn(db, { clinicId: a.clinic.id, petId: a.pet.id });
    await checkIn(db, { clinicId: a.clinic.id, petId: a.pet2.id });
    await checkIn(db, { clinicId: b.clinic.id, petId: b.pet.id });
    await changeTicketStatus(db, { clinicId: a.clinic.id, id: t.id, to: "LEFT", actorId: a.vet.id });
    const board = await listBoard(db, a.clinic.id, min(60));
    expect(board.active).toHaveLength(1);
    expect(board.past.map((p) => p.id)).toEqual([t.id]);
    expect((await listBoard(db, a.clinic.id, new Date(Date.now() + 60_000))).past).toHaveLength(0);
  });

  it("el contador del menú cuenta en espera y llamados, no los que están en atención", async () => {
    const { clinic, pet, pet2, vet } = await setup();
    const a = await checkIn(db, { clinicId: clinic.id, petId: pet.id });
    const b = await checkIn(db, { clinicId: clinic.id, petId: pet2.id });
    expect(await waitingCount(db, clinic.id)).toBe(2);
    await changeTicketStatus(db, { clinicId: clinic.id, id: a.id, to: "CALLED", actorId: vet.id });
    expect(await waitingCount(db, clinic.id)).toBe(2);
    await changeTicketStatus(db, { clinicId: clinic.id, id: a.id, to: "IN_PROGRESS", actorId: vet.id });
    expect(await waitingCount(db, clinic.id)).toBe(1);
    await changeTicketStatus(db, { clinicId: clinic.id, id: b.id, to: "LEFT", actorId: vet.id });
    expect(await waitingCount(db, clinic.id)).toBe(0);
  });
});

describe("estados", () => {
  it("camino completo: llamar asigna al profesional, empezar y terminar marcan los tiempos", async () => {
    const { clinic, pet, vet } = await setup();
    const t = await checkIn(db, { clinicId: clinic.id, petId: pet.id });
    const called = await changeTicketStatus(db, { clinicId: clinic.id, id: t.id, to: "CALLED", actorId: vet.id, actorRole: "VET" });
    expect(called).toMatchObject({ status: "CALLED", staffUserId: vet.id });
    expect(called.calledAt).not.toBeNull();
    const started = await changeTicketStatus(db, { clinicId: clinic.id, id: t.id, to: "IN_PROGRESS", actorId: vet.id });
    expect(started.startedAt).not.toBeNull();
    const done = await changeTicketStatus(db, { clinicId: clinic.id, id: t.id, to: "DONE", actorId: vet.id });
    expect(done.status).toBe("DONE");
    expect(done.finishedAt).not.toBeNull();
  });

  it("si llama recepción y el turno tiene profesional, queda asignado ese profesional", async () => {
    const { clinic, pet, vet, desk } = await setup();
    const appt = await db.appointment.create({ data: { clinicId: clinic.id, petId: pet.id, startsAt: new Date(), reason: "x", staffUserId: vet.id } });
    const t = await checkIn(db, { clinicId: clinic.id, petId: pet.id, appointmentId: appt.id });
    const called = await changeTicketStatus(db, { clinicId: clinic.id, id: t.id, to: "CALLED", actorId: desk.id, actorRole: "RECEPTION" });
    expect(called.staffUserId).toBe(vet.id);
  });

  it("devolver a la cola limpia el llamado y el profesional", async () => {
    const { clinic, pet, vet } = await setup();
    const t = await checkIn(db, { clinicId: clinic.id, petId: pet.id });
    await changeTicketStatus(db, { clinicId: clinic.id, id: t.id, to: "CALLED", actorId: vet.id });
    const back = await changeTicketStatus(db, { clinicId: clinic.id, id: t.id, to: "WAITING", actorId: vet.id });
    expect(back).toMatchObject({ status: "WAITING", staffUserId: null, calledAt: null });
  });

  it("empezar sin llamar es válido y deja a quien empieza como profesional", async () => {
    const { clinic, pet, vet } = await setup();
    const t = await checkIn(db, { clinicId: clinic.id, petId: pet.id });
    const started = await changeTicketStatus(db, { clinicId: clinic.id, id: t.id, to: "IN_PROGRESS", actorId: vet.id });
    expect(started).toMatchObject({ status: "IN_PROGRESS", staffUserId: vet.id });
  });

  it("terminar un ingreso que vino de un turno marca el turno como atendido (también con cobro pendiente)", async () => {
    const { clinic, pet, vet, pet2 } = await setup();
    const a1 = await db.appointment.create({ data: { clinicId: clinic.id, petId: pet.id, startsAt: new Date(), reason: "x", status: "CONFIRMED" } });
    const a2 = await db.appointment.create({ data: { clinicId: clinic.id, petId: pet2.id, startsAt: new Date(), reason: "x", status: "SCHEDULED" } });
    for (const [appt, p, to] of [[a1, pet, "DONE"], [a2, pet2, "READY_TO_PAY"]] as const) {
      const t = await checkIn(db, { clinicId: clinic.id, petId: p.id, appointmentId: appt.id });
      await changeTicketStatus(db, { clinicId: clinic.id, id: t.id, to: "IN_PROGRESS", actorId: vet.id });
      expect((await db.appointment.findUniqueOrThrow({ where: { id: appt.id } })).status).toBe(appt.status); // todavía no
      await changeTicketStatus(db, { clinicId: clinic.id, id: t.id, to, actorId: vet.id });
      expect((await db.appointment.findUniqueOrThrow({ where: { id: appt.id } })).status).toBe("DONE");
    }
  });

  it("irse no cambia el turno de la agenda", async () => {
    const { clinic, pet, vet } = await setup();
    const appt = await db.appointment.create({ data: { clinicId: clinic.id, petId: pet.id, startsAt: new Date(), reason: "x", status: "CONFIRMED" } });
    const t = await checkIn(db, { clinicId: clinic.id, petId: pet.id, appointmentId: appt.id });
    await changeTicketStatus(db, { clinicId: clinic.id, id: t.id, to: "LEFT", actorId: vet.id });
    expect((await db.appointment.findUniqueOrThrow({ where: { id: appt.id } })).status).toBe("CONFIRMED");
  });

  it("para cobrar → listo conserva la hora de fin", async () => {
    const { clinic, pet, vet } = await setup();
    const t = await checkIn(db, { clinicId: clinic.id, petId: pet.id });
    await changeTicketStatus(db, { clinicId: clinic.id, id: t.id, to: "IN_PROGRESS", actorId: vet.id });
    const pay = await changeTicketStatus(db, { clinicId: clinic.id, id: t.id, to: "READY_TO_PAY", actorId: vet.id });
    const closed = await changeTicketStatus(db, { clinicId: clinic.id, id: t.id, to: "DONE", actorId: vet.id });
    expect(closed.finishedAt?.getTime()).toBe(pay.finishedAt?.getTime());
  });

  it("transiciones inválidas fallan con un mensaje claro y no cambian nada", async () => {
    const { clinic, pet, vet } = await setup();
    const t = await checkIn(db, { clinicId: clinic.id, petId: pet.id });
    await expect(changeTicketStatus(db, { clinicId: clinic.id, id: t.id, to: "DONE", actorId: vet.id })).rejects.toThrow(/No se puede pasar de “En espera” a “Terminó”/);
    await expect(changeTicketStatus(db, { clinicId: clinic.id, id: t.id, to: "READY_TO_PAY", actorId: vet.id })).rejects.toBeInstanceOf(DomainError);
    await changeTicketStatus(db, { clinicId: clinic.id, id: t.id, to: "LEFT", actorId: vet.id });
    await expect(changeTicketStatus(db, { clinicId: clinic.id, id: t.id, to: "WAITING", actorId: vet.id })).rejects.toThrow(/No se puede/);
    expect((await db.waitingTicket.findUniqueOrThrow({ where: { id: t.id } })).status).toBe("LEFT");
  });

  it("dos personas llamando a la vez: solo una gana (control de concurrencia)", async () => {
    const { clinic, pet, vet, desk } = await setup();
    const t = await checkIn(db, { clinicId: clinic.id, petId: pet.id });
    const results = await Promise.allSettled([
      changeTicketStatus(db, { clinicId: clinic.id, id: t.id, to: "CALLED", actorId: vet.id }),
      changeTicketStatus(db, { clinicId: clinic.id, id: t.id, to: "CALLED", actorId: desk.id }),
    ]);
    // Según el orden, el segundo ve CALLED → CALLED (inválido) o pierde la carrera: en ambos casos falla uno solo.
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
  });

  it("no cambia el estado de turnos de otra clínica", async () => {
    const a = await setup();
    const b = await setup();
    const t = await checkIn(db, { clinicId: a.clinic.id, petId: a.pet.id });
    await expect(changeTicketStatus(db, { clinicId: b.clinic.id, id: t.id, to: "CALLED", actorId: b.vet.id })).rejects.toThrow(/no existe/);
    expect((await db.waitingTicket.findUniqueOrThrow({ where: { id: t.id } })).status).toBe("WAITING");
  });
});

describe("mensajes entre mostrador y profesional", () => {
  it("se guardan en orden, con el autor, y recortan espacios", async () => {
    const { clinic, pet, desk, vet } = await setup();
    const t = await checkIn(db, { clinicId: clinic.id, petId: pet.id });
    await postTicketMessage(db, { clinicId: clinic.id, ticketId: t.id, authorId: desk.id, body: "  Ya está el dueño  ", now: min(2) });
    await postTicketMessage(db, { clinicId: clinic.id, ticketId: t.id, authorId: vet.id, body: "Voy", now: min(1) });
    const msgs = await listTicketMessages(db, clinic.id, t.id);
    expect(msgs.map((m) => [m.author.id, m.body])).toEqual([[desk.id, "Ya está el dueño"], [vet.id, "Voy"]]);
  });

  it("rechaza vacíos, muy largos y turnos de otra clínica", async () => {
    const a = await setup();
    const b = await setup();
    const t = await checkIn(db, { clinicId: a.clinic.id, petId: a.pet.id });
    await expect(postTicketMessage(db, { clinicId: a.clinic.id, ticketId: t.id, authorId: a.desk.id, body: "   " })).rejects.toThrow(/Escribí/);
    await expect(postTicketMessage(db, { clinicId: a.clinic.id, ticketId: t.id, authorId: a.desk.id, body: "x".repeat(501) })).rejects.toThrow(/muy largo/);
    await expect(postTicketMessage(db, { clinicId: b.clinic.id, ticketId: t.id, authorId: b.desk.id, body: "hola" })).rejects.toThrow(/no existe/);
    expect(await listTicketMessages(db, b.clinic.id, t.id)).toEqual([]);
    await expect(markTicketRead(db, b.clinic.id, t.id, b.desk.id)).rejects.toThrow(/no existe/);
  });

  it("indicador de no leídos: cuenta los de otros, se limpia al leer y vuelve con uno nuevo", async () => {
    const { clinic, pet, desk, vet } = await setup();
    const t = await checkIn(db, { clinicId: clinic.id, petId: pet.id, createdById: desk.id });
    await changeTicketStatus(db, { clinicId: clinic.id, id: t.id, to: "CALLED", actorId: vet.id });
    await postTicketMessage(db, { clinicId: clinic.id, ticketId: t.id, authorId: desk.id, body: "Uno", now: min(5) });
    await postTicketMessage(db, { clinicId: clinic.id, ticketId: t.id, authorId: desk.id, body: "Dos", now: min(4) });

    const forVet = await unreadMessages(db, clinic.id, vet.id);
    expect(forVet).toHaveLength(1);
    expect(forVet[0]).toMatchObject({ ticketId: t.id, count: 2, mine: true, petName: "Firulais" });
    expect(forVet[0].last.body).toBe("Dos");
    // Quien escribió no tiene nada sin leer
    expect(await unreadMessages(db, clinic.id, desk.id)).toEqual([]);

    await markTicketRead(db, clinic.id, t.id, vet.id);
    expect(await unreadMessages(db, clinic.id, vet.id)).toEqual([]);
    await postTicketMessage(db, { clinicId: clinic.id, ticketId: t.id, authorId: desk.id, body: "Tres" });
    expect((await unreadMessages(db, clinic.id, vet.id))[0].count).toBe(1);
  });

  it("el mensaje de un turno que no es mío no figura como dirigido a mí; los turnos cerrados no cuentan", async () => {
    const { clinic, pet, desk, vet } = await setup();
    const other = await seedStaff(db, clinic.id, "VET");
    const t = await checkIn(db, { clinicId: clinic.id, petId: pet.id, createdById: desk.id });
    await changeTicketStatus(db, { clinicId: clinic.id, id: t.id, to: "CALLED", actorId: vet.id });
    await postTicketMessage(db, { clinicId: clinic.id, ticketId: t.id, authorId: desk.id, body: "Hola" });
    expect((await unreadMessages(db, clinic.id, other.id))[0].mine).toBe(false);
    await changeTicketStatus(db, { clinicId: clinic.id, id: t.id, to: "LEFT", actorId: vet.id });
    expect(await unreadMessages(db, clinic.id, vet.id)).toEqual([]);
  });
});

describe("pantalla de llamados y cobro", () => {
  it("la pantalla solo trae nombre, especie, foto y área de los llamados (nada del dueño)", async () => {
    const { clinic, pet, pet2, vet } = await setup();
    const a = await checkIn(db, { clinicId: clinic.id, petId: pet.id, area: "BATH" });
    await checkIn(db, { clinicId: clinic.id, petId: pet2.id });
    await changeTicketStatus(db, { clinicId: clinic.id, id: a.id, to: "CALLED", actorId: vet.id });
    const screen = await callsForScreen(db, clinic.id);
    expect(screen.waiting).toBe(1);
    expect(screen.called).toHaveLength(1);
    expect(screen.called[0].pet).toEqual({ name: "Firulais", species: "DOG", photoUrl: null });
    expect(Object.keys(screen.called[0]).sort()).toEqual(["area", "calledAt", "id", "pet"]);
  });

  it("la pantalla es de la clínica: no muestra llamados de otra", async () => {
    const a = await setup();
    const b = await setup();
    const t = await checkIn(db, { clinicId: a.clinic.id, petId: a.pet.id });
    await changeTicketStatus(db, { clinicId: a.clinic.id, id: t.id, to: "CALLED", actorId: a.vet.id });
    expect((await callsForScreen(db, b.clinic.id)).called).toHaveLength(0);
  });

  it("para cobrar enlaza con la comanda abierta de la mascota (solo de la clínica)", async () => {
    const a = await setup();
    const b = await setup();
    const sale = await db.sale.create({ data: { clinicId: a.clinic.id, number: 1, status: "OPEN", source: "ORDER", petId: a.pet.id } });
    await db.sale.create({ data: { clinicId: a.clinic.id, number: 2, status: "COMPLETED", petId: a.pet2.id } });
    const m = await pendingSaleByPet(db, a.clinic.id, [a.pet.id, a.pet2.id]);
    expect(m.get(a.pet.id)).toBe(sale.id);
    expect(m.has(a.pet2.id)).toBe(false);
    expect((await pendingSaleByPet(db, b.clinic.id, [a.pet.id])).size).toBe(0);
    expect((await pendingSaleByPet(db, a.clinic.id, [])).size).toBe(0);
  });
});

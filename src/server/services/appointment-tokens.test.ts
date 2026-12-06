import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { PrismaClient } from "@prisma/client";
import { issueAppointmentTokens, peekAppointmentToken, respondWithToken } from "./appointment-tokens";
import { createTestDb, seedClinic } from "./test-utils";

let db: PrismaClient;
beforeAll(() => {
  db = createTestDb();
});
afterAll(async () => {
  await db.$disconnect();
});

const H = 3_600_000;

async function setup(status = "SCHEDULED", hoursAhead = 20) {
  const base = await seedClinic(db);
  const now = new Date();
  const appt = await db.appointment.create({ data: { clinicId: base.clinic.id, petId: base.pet.id, startsAt: new Date(now.getTime() + hoursAhead * H), reason: "Control", status } });
  const tokens = await issueAppointmentTokens(db, appt.id, appt.startsAt);
  return { ...base, appt, tokens, now };
}

describe("tokens de turno", () => {
  it("emite un token por propósito y guarda solo el hash", async () => {
    const { appt, tokens } = await setup();
    expect(tokens.CONFIRM).not.toBe(tokens.CANCEL);
    expect(tokens.CONFIRM.length).toBeGreaterThan(30);
    const rows = await db.appointmentToken.findMany({ where: { appointmentId: appt.id } });
    expect(rows).toHaveLength(2);
    for (const r of rows) expect([tokens.CONFIRM, tokens.CANCEL]).not.toContain(r.tokenHash);
  });

  it("confirmar pasa el turno a CONFIRMED y registra la respuesta del dueño", async () => {
    const { clinic, appt, tokens, now } = await setup();
    const res = await respondWithToken(db, clinic.id, tokens.CONFIRM, now);
    expect(res).toMatchObject({ ok: true, outcome: "CONFIRMED", petName: "Firulais" });
    const after = await db.appointment.findUniqueOrThrow({ where: { id: appt.id } });
    expect(after.status).toBe("CONFIRMED");
    expect(after.ownerResponse).toBe("CONFIRMED");
    expect(after.ownerRespondedAt).not.toBeNull();
  });

  it("cancelar pasa el turno a CANCELLED (libera el horario)", async () => {
    const { clinic, appt, tokens, now } = await setup("CONFIRMED");
    const res = await respondWithToken(db, clinic.id, tokens.CANCEL, now);
    expect(res).toMatchObject({ ok: true, outcome: "CANCELLED" });
    const after = await db.appointment.findUniqueOrThrow({ where: { id: appt.id } });
    expect(after.status).toBe("CANCELLED");
    expect(after.ownerResponse).toBe("CANCELLED");
  });

  it("es de un solo uso: el segundo canje falla y no cambia nada", async () => {
    const { clinic, appt, tokens, now } = await setup();
    expect((await respondWithToken(db, clinic.id, tokens.CONFIRM, now)).ok).toBe(true);
    const again = await respondWithToken(db, clinic.id, tokens.CONFIRM, now);
    expect(again).toMatchObject({ ok: false, reason: "used" });
    expect((await db.appointment.findUniqueOrThrow({ where: { id: appt.id } })).status).toBe("CONFIRMED");
  });

  it("al usar un link se invalida el otro del mismo turno (no se puede confirmar y después cancelar con el email)", async () => {
    const { clinic, appt, tokens, now } = await setup();
    await respondWithToken(db, clinic.id, tokens.CONFIRM, now);
    const cancel = await respondWithToken(db, clinic.id, tokens.CANCEL, now);
    expect(cancel).toMatchObject({ ok: false, reason: "used" });
    expect((await db.appointment.findUniqueOrThrow({ where: { id: appt.id } })).status).toBe("CONFIRMED");
  });

  it("cada token sirve para UN propósito: el de confirmar nunca cancela", async () => {
    const { clinic, appt, tokens, now } = await setup();
    const res = await respondWithToken(db, clinic.id, tokens.CONFIRM, now);
    expect(res.ok && res.outcome).toBe("CONFIRMED");
    expect((await db.appointment.findUniqueOrThrow({ where: { id: appt.id } })).status).not.toBe("CANCELLED");
    const peek = await peekAppointmentToken(db, clinic.id, tokens.CANCEL, now);
    expect(peek.purpose).toBe("CANCEL");
  });

  it("vence cuando empieza el turno", async () => {
    const { clinic, appt, tokens } = await setup();
    const justBefore = new Date(appt.startsAt.getTime() - 1000);
    expect((await peekAppointmentToken(db, clinic.id, tokens.CONFIRM, justBefore)).state).toBe("ok");
    const after = new Date(appt.startsAt.getTime() + 1000);
    expect((await peekAppointmentToken(db, clinic.id, tokens.CONFIRM, after)).state).toBe("expired");
    expect(await respondWithToken(db, clinic.id, tokens.CONFIRM, after)).toMatchObject({ ok: false, reason: "expired" });
    expect((await db.appointment.findUniqueOrThrow({ where: { id: appt.id } })).status).toBe("SCHEDULED");
  });

  it("no cruza clínicas: el token de otra clínica es como uno inexistente", async () => {
    const a = await setup();
    const b = await seedClinic(db);
    expect(await peekAppointmentToken(db, b.clinic.id, a.tokens.CONFIRM, a.now)).toEqual({ state: "invalid" });
    expect(await respondWithToken(db, b.clinic.id, a.tokens.CONFIRM, a.now)).toEqual({ ok: false, reason: "invalid" });
    expect((await db.appointment.findUniqueOrThrow({ where: { id: a.appt.id } })).status).toBe("SCHEDULED");
  });

  it("tokens inventados, vacíos o demasiado cortos/largos son inválidos", async () => {
    const { clinic, now } = await setup();
    for (const raw of ["", "abc", "x".repeat(40), "y".repeat(300)]) {
      expect(await respondWithToken(db, clinic.id, raw, now)).toEqual({ ok: false, reason: "invalid" });
      expect((await peekAppointmentToken(db, clinic.id, raw, now)).state).toBe("invalid");
    }
  });

  it("si el turno ya fue atendido o cancelado, el link se gasta pero no cambia el turno", async () => {
    const done = await setup("DONE");
    const res = await respondWithToken(db, done.clinic.id, done.tokens.CANCEL, done.now);
    expect(res).toMatchObject({ ok: false, reason: "closed" });
    expect((await db.appointment.findUniqueOrThrow({ where: { id: done.appt.id } })).status).toBe("DONE");
    const gone = await setup("CANCELLED");
    expect(await respondWithToken(db, gone.clinic.id, gone.tokens.CONFIRM, gone.now)).toMatchObject({ ok: false, reason: "closed" });
    expect((await db.appointment.findUniqueOrThrow({ where: { id: gone.appt.id } })).status).toBe("CANCELLED");
  });

  it("peek no gasta el token (un prefetch del correo no lo consume)", async () => {
    const { clinic, tokens, now } = await setup();
    await peekAppointmentToken(db, clinic.id, tokens.CONFIRM, now);
    await peekAppointmentToken(db, clinic.id, tokens.CONFIRM, now);
    expect((await respondWithToken(db, clinic.id, tokens.CONFIRM, now)).ok).toBe(true);
  });

  it("la vista previa solo expone mascota, clínica y horario", async () => {
    const { clinic, appt, tokens, now } = await setup();
    const peek = await peekAppointmentToken(db, clinic.id, tokens.CONFIRM, now);
    expect(Object.keys(peek).sort()).toEqual(["appointmentStatus", "clinicName", "petName", "purpose", "startsAt", "state"]);
    expect(peek.startsAt).toEqual(appt.startsAt);
  });

  it("dos canjes simultáneos del mismo token: solo uno gana", async () => {
    const { clinic, tokens, now } = await setup();
    const [a, b] = await Promise.all([respondWithToken(db, clinic.id, tokens.CONFIRM, now), respondWithToken(db, clinic.id, tokens.CONFIRM, now)]);
    expect([a.ok, b.ok].filter(Boolean)).toHaveLength(1);
  });
});

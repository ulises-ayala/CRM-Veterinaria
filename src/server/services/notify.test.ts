import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { PrismaClient } from "@prisma/client";
import { runNotifications } from "./notify";
import { createTestDb, seedClinic } from "./test-utils";
import { addDays, todayDate } from "@/lib/dates";
import { hashToken } from "./portal-tokens";
import type { NotificationChannel } from "@/server/notifications/types";

let db: PrismaClient;
beforeAll(() => {
  db = createTestDb();
});
afterAll(async () => {
  await db.$disconnect();
});

const inHours = (from: Date, h: number) => new Date(from.getTime() + h * 3_600_000);

function fakeChannel(fail = false) {
  const sent: { to: string; subject?: string; body: string }[] = [];
  const channel: NotificationChannel = {
    name: "EMAIL",
    async send(to, message) {
      if (fail) return { ok: false, error: "smtp caído" };
      sent.push({ to, ...message });
      return { ok: true };
    },
  };
  return { channel, sent };
}

async function withEmail(clinicId: string, ownerId: string) {
  await db.owner.update({ where: { id: ownerId }, data: { email: `o-${ownerId}@test.vet` } });
  return clinicId;
}

describe("runNotifications", () => {
  it("avisa recordatorios dentro de la ventana (incluye vencidos), guarda Notification y marca NOTIFIED", async () => {
    const { clinic, owner, pet } = await seedClinic(db);
    await withEmail(clinic.id, owner.id);
    const today = todayDate(clinic.timezone);
    const soon = await db.reminder.create({ data: { clinicId: clinic.id, petId: pet.id, title: "Antirrábica", dueDate: addDays(today, 3) } });
    const late = await db.reminder.create({ data: { clinicId: clinic.id, petId: pet.id, title: "Séxtuple", dueDate: addDays(today, -10) } });
    const far = await db.reminder.create({ data: { clinicId: clinic.id, petId: pet.id, title: "Lejano", dueDate: addDays(today, 60) } });

    const { channel, sent } = fakeChannel();
    const res = await runNotifications(db, channel, { clinicId: clinic.id });

    expect(res.remindersSent).toBe(2);
    expect(sent).toHaveLength(2);
    expect(sent[0].to).toBe(`o-${owner.id}@test.vet`);
    expect((await db.reminder.findUniqueOrThrow({ where: { id: soon.id } })).status).toBe("NOTIFIED");
    expect((await db.reminder.findUniqueOrThrow({ where: { id: late.id } })).notifiedAt).not.toBeNull();
    expect((await db.reminder.findUniqueOrThrow({ where: { id: far.id } })).status).toBe("PENDING");
    expect(await db.notification.count({ where: { clinicId: clinic.id, channel: "EMAIL", status: "SENT" } })).toBe(2);
  });

  it("sin envío de emails configurado no marca nada como avisado", async () => {
    const { clinic, owner, pet } = await seedClinic(db);
    await withEmail(clinic.id, owner.id);
    const reminder = await db.reminder.create({ data: { clinicId: clinic.id, petId: pet.id, title: "Antirrábica", dueDate: todayDate(clinic.timezone) } });
    const { channel, sent } = fakeChannel();
    const res = await runNotifications(db, () => ({ ...channel, disabled: true }), { clinicId: clinic.id });
    expect(res).toMatchObject({ clinicsWithoutChannel: 1, remindersSent: 0, failed: 0 });
    expect(sent).toHaveLength(0);
    expect((await db.reminder.findUniqueOrThrow({ where: { id: reminder.id } })).status).toBe("PENDING");
    expect(await db.notification.count({ where: { clinicId: clinic.id } })).toBe(0);
  });

  it("es idempotente: una segunda corrida no reenvía nada", async () => {
    const { clinic, owner, pet } = await seedClinic(db);
    await withEmail(clinic.id, owner.id);
    const today = todayDate(clinic.timezone);
    await db.reminder.create({ data: { clinicId: clinic.id, petId: pet.id, title: "Antirrábica", dueDate: addDays(today, 2) } });
    const now = new Date();
    await db.appointment.create({ data: { clinicId: clinic.id, petId: pet.id, startsAt: inHours(now, 10), reason: "Control" } });

    const first = fakeChannel();
    const r1 = await runNotifications(db, first.channel, { clinicId: clinic.id, now });
    expect(r1.remindersSent + r1.appointmentsSent).toBe(2);

    const second = fakeChannel();
    const r2 = await runNotifications(db, second.channel, { clinicId: clinic.id, now });
    expect(r2.remindersSent + r2.appointmentsSent).toBe(0);
    expect(second.sent).toHaveLength(0);
    expect(await db.notification.count({ where: { clinicId: clinic.id } })).toBe(2);
  });

  it("avisa los turnos que empiezan dentro de la anticipación (24 h por defecto), no los cancelados ni los de afuera", async () => {
    const { clinic, owner, pet } = await seedClinic(db);
    await withEmail(clinic.id, owner.id);
    const now = new Date();
    const inside = await db.appointment.create({ data: { clinicId: clinic.id, petId: pet.id, startsAt: inHours(now, 23), reason: "Vacuna" } });
    await db.appointment.create({ data: { clinicId: clinic.id, petId: pet.id, startsAt: inHours(now, 5), reason: "Cancelado", status: "CANCELLED" } });
    await db.appointment.create({ data: { clinicId: clinic.id, petId: pet.id, startsAt: inHours(now, 25), reason: "Afuera de la ventana" } });
    await db.appointment.create({ data: { clinicId: clinic.id, petId: pet.id, startsAt: inHours(now, -2), reason: "Ya empezó" } });

    const { channel, sent } = fakeChannel();
    const res = await runNotifications(db, channel, { clinicId: clinic.id, now });
    expect(res.appointmentsSent).toBe(1);
    expect(sent).toHaveLength(1);
    const n = await db.notification.findFirstOrThrow({ where: { clinicId: clinic.id } });
    expect(n.appointmentId).toBe(inside.id);
    expect(n.channel).toBe("EMAIL");
  });

  it("respeta la anticipación configurada de la clínica (2 h y 48 h)", async () => {
    const short = await seedClinic(db);
    await withEmail(short.clinic.id, short.owner.id);
    await db.clinic.update({ where: { id: short.clinic.id }, data: { noticeLeadHours: 2 } });
    const now = new Date();
    await db.appointment.create({ data: { clinicId: short.clinic.id, petId: short.pet.id, startsAt: inHours(now, 1), reason: "En una hora" } });
    await db.appointment.create({ data: { clinicId: short.clinic.id, petId: short.pet.id, startsAt: inHours(now, 3), reason: "En tres horas" } });
    expect((await runNotifications(db, fakeChannel().channel, { clinicId: short.clinic.id, now })).appointmentsSent).toBe(1);
    // Más tarde, el de 3 h entra en la ventana y se avisa; el primero no se repite.
    const later = inHours(now, 1.5);
    expect((await runNotifications(db, fakeChannel().channel, { clinicId: short.clinic.id, now: later })).appointmentsSent).toBe(1);

    const long = await seedClinic(db);
    await withEmail(long.clinic.id, long.owner.id);
    await db.clinic.update({ where: { id: long.clinic.id }, data: { noticeLeadHours: 48 } });
    await db.appointment.create({ data: { clinicId: long.clinic.id, petId: long.pet.id, startsAt: inHours(now, 40), reason: "En 40 h" } });
    await db.appointment.create({ data: { clinicId: long.clinic.id, petId: long.pet.id, startsAt: inHours(now, 50), reason: "En 50 h" } });
    expect((await runNotifications(db, fakeChannel().channel, { clinicId: long.clinic.id, now })).appointmentsSent).toBe(1);
  });

  it("el email trae los links de confirmar y cancelar (un token por propósito, vencen al empezar el turno)", async () => {
    const { clinic, owner, pet } = await seedClinic(db);
    await withEmail(clinic.id, owner.id);
    const now = new Date();
    const startsAt = inHours(now, 6);
    const appt = await db.appointment.create({ data: { clinicId: clinic.id, petId: pet.id, startsAt, reason: "Control" } });

    const { channel, sent } = fakeChannel();
    await runNotifications(db, channel, { clinicId: clinic.id, now, baseUrl: "https://huella.test/" });
    const urls = [...sent[0].body.matchAll(/https:\/\/huella\.test\/c\/([^/]+)\/turno\?t=([\w-]+)/g)];
    expect(urls).toHaveLength(2);
    expect(urls[0][1]).toBe(clinic.slug);
    const tokens = await db.appointmentToken.findMany({ where: { appointmentId: appt.id } });
    expect(tokens.map((t) => t.purpose).sort()).toEqual(["CANCEL", "CONFIRM"]);
    for (const t of tokens) expect(t.expiresAt.getTime()).toBe(startsAt.getTime());
    // Los links del email son los que están hasheados en la base
    const hashes = new Set(tokens.map((t) => t.tokenHash));
    for (const u of urls) expect(hashes.has(hashToken(u[2]))).toBe(true);
    expect(sent[0].body).toContain(`${new Intl.DateTimeFormat("es-AR", { timeZone: clinic.timezone, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(startsAt)} hs`);

    // Idempotente: otra corrida no manda ni emite tokens nuevos
    await runNotifications(db, channel, { clinicId: clinic.id, now });
    expect(sent).toHaveLength(1);
    expect(await db.appointmentToken.count({ where: { appointmentId: appt.id } })).toBe(2);
  });

  it("incluye los turnos CONFIRMED y si el envío falla guarda FAILED y reintenta sin duplicar", async () => {
    const { clinic, owner, pet } = await seedClinic(db);
    await withEmail(clinic.id, owner.id);
    const now = new Date();
    await db.appointment.create({ data: { clinicId: clinic.id, petId: pet.id, startsAt: inHours(now, 8), reason: "Control", status: "CONFIRMED" } });
    const bad = await runNotifications(db, fakeChannel(true).channel, { clinicId: clinic.id, now });
    expect(bad.failed).toBe(1);
    expect(await db.notification.count({ where: { clinicId: clinic.id, status: "FAILED" } })).toBe(1);
    const ok = await runNotifications(db, fakeChannel().channel, { clinicId: clinic.id, now });
    expect(ok.appointmentsSent).toBe(1);
    const again = await runNotifications(db, fakeChannel().channel, { clinicId: clinic.id, now });
    expect(again.appointmentsSent).toBe(0);
  });

  it("si el envío falla guarda FAILED y deja el recordatorio PENDING para reintentar", async () => {
    const { clinic, owner, pet } = await seedClinic(db);
    await withEmail(clinic.id, owner.id);
    const r = await db.reminder.create({ data: { clinicId: clinic.id, petId: pet.id, title: "Antirrábica", dueDate: addDays(todayDate(clinic.timezone), 1) } });

    const res = await runNotifications(db, fakeChannel(true).channel, { clinicId: clinic.id });
    expect(res.failed).toBe(1);
    expect((await db.reminder.findUniqueOrThrow({ where: { id: r.id } })).status).toBe("PENDING");
    expect((await db.notification.findFirstOrThrow({ where: { clinicId: clinic.id } })).status).toBe("FAILED");

    // reintento exitoso en la próxima corrida
    const ok = await runNotifications(db, fakeChannel().channel, { clinicId: clinic.id });
    expect(ok.remindersSent).toBe(1);
  });

  it("no avisa a dueños sin email ni a mascotas fallecidas, y no cruza clínicas", async () => {
    const a = await seedClinic(db);
    const b = await seedClinic(db);
    await withEmail(b.clinic.id, b.owner.id);
    const today = todayDate(a.clinic.timezone);
    await db.reminder.create({ data: { clinicId: a.clinic.id, petId: a.pet.id, title: "Sin email", dueDate: addDays(today, 1) } });
    await db.pet.update({ where: { id: b.pet.id }, data: { deceased: true } });
    await db.reminder.create({ data: { clinicId: b.clinic.id, petId: b.pet.id, title: "Fallecida", dueDate: addDays(today, 1) } });

    const { channel, sent } = fakeChannel();
    const res = await runNotifications(db, channel, { clinicId: a.clinic.id });
    expect(res.skippedNoEmail).toBe(1);
    expect(res.remindersSent).toBe(0);
    await runNotifications(db, channel, { clinicId: b.clinic.id });
    expect(sent).toHaveLength(0);
  });
});

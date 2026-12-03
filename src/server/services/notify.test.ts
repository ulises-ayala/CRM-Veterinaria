import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { PrismaClient } from "@prisma/client";
import { runNotifications } from "./notify";
import { createTestDb, seedClinic } from "./test-utils";
import { addDays, todayDate, zonedInstant } from "@/lib/dates";
import type { NotificationChannel } from "@/server/notifications/types";

let db: PrismaClient;
beforeAll(() => {
  db = createTestDb();
});
afterAll(async () => {
  await db.$disconnect();
});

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

  it("es idempotente: una segunda corrida no reenvía nada", async () => {
    const { clinic, owner, pet } = await seedClinic(db);
    await withEmail(clinic.id, owner.id);
    const today = todayDate(clinic.timezone);
    await db.reminder.create({ data: { clinicId: clinic.id, petId: pet.id, title: "Antirrábica", dueDate: addDays(today, 2) } });
    await db.appointment.create({ data: { clinicId: clinic.id, petId: pet.id, startsAt: zonedInstant(1, 10), reason: "Control" } });

    const first = fakeChannel();
    const r1 = await runNotifications(db, first.channel, { clinicId: clinic.id });
    expect(r1.remindersSent + r1.appointmentsSent).toBe(2);

    const second = fakeChannel();
    const r2 = await runNotifications(db, second.channel, { clinicId: clinic.id });
    expect(r2.remindersSent + r2.appointmentsSent).toBe(0);
    expect(second.sent).toHaveLength(0);
    expect(await db.notification.count({ where: { clinicId: clinic.id } })).toBe(2);
  });

  it("avisa solo los turnos de mañana, no cancelados", async () => {
    const { clinic, owner, pet } = await seedClinic(db);
    await withEmail(clinic.id, owner.id);
    const tomorrow = await db.appointment.create({ data: { clinicId: clinic.id, petId: pet.id, startsAt: zonedInstant(1, 15, 30), reason: "Vacuna" } });
    await db.appointment.create({ data: { clinicId: clinic.id, petId: pet.id, startsAt: zonedInstant(1, 9), reason: "Cancelado", status: "CANCELLED" } });
    await db.appointment.create({ data: { clinicId: clinic.id, petId: pet.id, startsAt: zonedInstant(2, 9), reason: "Pasado mañana" } });
    await db.appointment.create({ data: { clinicId: clinic.id, petId: pet.id, startsAt: zonedInstant(0, 9), reason: "Hoy" } });

    const { channel, sent } = fakeChannel();
    const res = await runNotifications(db, channel, { clinicId: clinic.id });
    expect(res.appointmentsSent).toBe(1);
    expect(sent[0].body).toContain("15:30");
    const n = await db.notification.findFirstOrThrow({ where: { clinicId: clinic.id } });
    expect(n.appointmentId).toBe(tomorrow.id);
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

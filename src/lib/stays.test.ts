import { describe, expect, it } from "vitest";
import { addDays, localToInstant, todayDate } from "./dates";
import {
  canStay,
  chargeableNights,
  doseState,
  intervalsOverlap,
  isScheduledTime,
  pendingDoses,
  scheduleTimes,
  stayDayNumber,
  vitalsAlerts,
} from "./stays";

const TZ = "America/Argentina/Buenos_Aires";
const at = (d: string, t: string) => localToInstant(d, t, TZ)!;
const H = 3_600_000;

describe("chargeableNights (regla: noches calendario, mínimo 1)", () => {
  it("cuenta las noches entre el día de ingreso y el del alta", () => {
    expect(chargeableNights(at("2027-03-01", "18:00"), at("2027-03-03", "10:00"), TZ)).toBe(2);
    expect(chargeableNights(at("2027-03-01", "08:00"), at("2027-03-08", "20:00"), TZ)).toBe(7);
  });
  it("el mismo día cuenta como una noche (mínimo 1)", () => {
    expect(chargeableNights(at("2027-03-01", "09:00"), at("2027-03-01", "17:00"), TZ)).toBe(1);
  });
  it("usa el día local de la clínica, no el de UTC (23:30 locales ya es el día siguiente en UTC)", () => {
    // ingresa 23:30 del 1/3 local (= 02:30 UTC del 2/3) y sale 08:00 del 2/3 local: una noche
    expect(chargeableNights(at("2027-03-01", "23:30"), at("2027-03-02", "08:00"), TZ)).toBe(1);
    expect(chargeableNights(at("2027-03-01", "23:30"), at("2027-03-03", "08:00"), TZ)).toBe(2);
  });
});

describe("stayDayNumber", () => {
  it("el día de ingreso es el día 1", () => {
    expect(stayDayNumber(at("2027-03-01", "10:00"), at("2027-03-01", "22:00"), TZ)).toBe(1);
    expect(stayDayNumber(at("2027-03-01", "10:00"), at("2027-03-04", "07:00"), TZ)).toBe(4);
  });
});

describe("scheduleTimes", () => {
  const start = at("2027-03-01", "08:00");
  it("genera las dosis cada N horas a partir del inicio, cruzando días", () => {
    const t = scheduleTimes({ startsAt: start, everyHours: 8, from: start, to: new Date(start.getTime() + 24 * H) });
    expect(t.map((d) => (d.getTime() - start.getTime()) / H)).toEqual([0, 8, 16, 24]);
  });
  it("respeta la ventana: arranca en la primera dosis >= from", () => {
    const t = scheduleTimes({ startsAt: start, everyHours: 12, from: new Date(start.getTime() + 13 * H), to: new Date(start.getTime() + 60 * H) });
    expect(t.map((d) => (d.getTime() - start.getTime()) / H)).toEqual([24, 36, 48, 60]);
  });
  it("no pasa de endsAt y no genera nada antes del inicio", () => {
    const t = scheduleTimes({ startsAt: start, everyHours: 6, from: new Date(start.getTime() - 48 * H), to: new Date(start.getTime() + 48 * H), endsAt: new Date(start.getTime() + 13 * H) });
    expect(t.map((d) => (d.getTime() - start.getTime()) / H)).toEqual([0, 6, 12]);
  });
  it("frecuencia inválida no genera nada", () => {
    expect(scheduleTimes({ startsAt: start, everyHours: 0, from: start, to: addDays(start, 2) })).toEqual([]);
  });
  it("cada 24 h mantiene la hora local en días consecutivos", () => {
    const s = at("2027-03-01", "21:30");
    const t = scheduleTimes({ startsAt: s, everyHours: 24, from: s, to: new Date(s.getTime() + 3 * 24 * H) });
    expect(t).toHaveLength(4);
    expect(t.every((d) => new Intl.DateTimeFormat("es-AR", { timeZone: TZ, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(d) === "21:30")).toBe(true);
  });
});

describe("doseState / pendingDoses", () => {
  const now = at("2027-03-05", "12:00");
  it("clasifica atrasada, para ahora y próxima", () => {
    expect(doseState(new Date(now.getTime() - 2 * H), now)).toBe("OVERDUE");
    expect(doseState(new Date(now.getTime() - 10 * 60_000), now)).toBe("DUE");
    expect(doseState(new Date(now.getTime() + 10 * 60_000), now)).toBe("DUE");
    expect(doseState(new Date(now.getTime() + 3 * H), now)).toBe("UPCOMING");
  });
  it("las dosis ya resueltas no figuran como pendientes", () => {
    const startsAt = new Date(now.getTime() - 24 * H);
    const resolved = new Set([startsAt.getTime() + 8 * H, startsAt.getTime() + 16 * H]);
    const p = pendingDoses({ orderId: "o", startsAt, everyHours: 8, active: true, resolved, now });
    const hrs = p.map((d) => (d.scheduledFor.getTime() - startsAt.getTime()) / H);
    expect(hrs).toEqual([0, 24]);
    expect(p.find((d) => d.scheduledFor.getTime() === startsAt.getTime())?.state).toBe("OVERDUE");
    expect(p.find((d) => d.scheduledFor.getTime() === startsAt.getTime() + 24 * H)?.state).toBe("DUE");
  });
  it("una indicación suspendida no tiene pendientes", () => {
    expect(pendingDoses({ orderId: "o", startsAt: now, everyHours: 8, active: false, resolved: new Set(), now })).toEqual([]);
  });
  it("las atrasadas más viejas que la ventana de 24 h no cuentan como alerta", () => {
    const startsAt = new Date(now.getTime() - 5 * 24 * H);
    const p = pendingDoses({ orderId: "o", startsAt, everyHours: 12, active: true, resolved: new Set(), now });
    expect(p.every((d) => d.scheduledFor.getTime() >= now.getTime() - 24 * H)).toBe(true);
  });
});

describe("isScheduledTime", () => {
  const startsAt = at("2027-03-01", "08:00");
  it("solo acepta horarios del cronograma", () => {
    expect(isScheduledTime({ startsAt, everyHours: 8, at: new Date(startsAt.getTime() + 16 * H) })).toBe(true);
    expect(isScheduledTime({ startsAt, everyHours: 8, at: new Date(startsAt.getTime() + 15 * H) })).toBe(false);
    expect(isScheduledTime({ startsAt, everyHours: 8, at: new Date(startsAt.getTime() - 8 * H) })).toBe(false);
    expect(isScheduledTime({ startsAt, everyHours: 8, endsAt: new Date(startsAt.getTime() + 10 * H), at: new Date(startsAt.getTime() + 16 * H) })).toBe(false);
  });
});

describe("vitalsAlerts", () => {
  it("detecta fiebre, hipotermia, dolor y falta de apetito", () => {
    expect(vitalsAlerts({ temperatureC: 39.5 }).map((a) => a.kind)).toEqual(["FEVER"]);
    expect(vitalsAlerts({ temperatureC: 37.2 }).map((a) => a.kind)).toEqual(["HYPOTHERMIA"]);
    expect(vitalsAlerts({ painScore: 3, appetite: "NONE" }).map((a) => a.kind)).toEqual(["PAIN", "NO_APPETITE"]);
    expect(vitalsAlerts({ temperatureC: 38.5, painScore: 1, appetite: "NORMAL" })).toEqual([]);
  });
});

describe("intervalsOverlap", () => {
  const d = (n: number) => addDays(todayDate(TZ), n);
  it("detecta solapamientos, con bordes que se tocan sin pisarse y fines abiertos", () => {
    expect(intervalsOverlap(d(0), d(5), d(3), d(8))).toBe(true);
    expect(intervalsOverlap(d(0), d(3), d(3), d(6))).toBe(false);
    expect(intervalsOverlap(d(0), null, d(10), d(12))).toBe(true);
    expect(intervalsOverlap(d(5), d(6), d(0), d(2))).toBe(false);
  });
});

describe("canStay (permisos por rol)", () => {
  it("admin y veterinaria pueden todo", () => {
    for (const role of ["ADMIN", "VET"]) {
      expect(canStay(role, "HOSPITALIZATION", "admit")).toBe(true);
      expect(canStay(role, "HOSPITALIZATION", "orders")).toBe(true);
      expect(canStay(role, "HOSPITALIZATION", "entry", "VITALS")).toBe(true);
    }
  });
  it("recepción ingresa y da el alta solo en guardería", () => {
    expect(canStay("RECEPTION", "BOARDING", "admit")).toBe(true);
    expect(canStay("RECEPTION", "BOARDING", "discharge")).toBe(true);
    expect(canStay("RECEPTION", "HOSPITALIZATION", "admit")).toBe(false);
    expect(canStay("RECEPTION", "HOSPITALIZATION", "discharge")).toBe(false);
  });
  it("recepción anota alimentación (y notas en guardería), nunca signos vitales ni indicaciones", () => {
    expect(canStay("RECEPTION", "HOSPITALIZATION", "entry", "FEEDING")).toBe(true);
    expect(canStay("RECEPTION", "HOSPITALIZATION", "entry", "NOTE")).toBe(false);
    expect(canStay("RECEPTION", "BOARDING", "entry", "NOTE")).toBe(true);
    expect(canStay("RECEPTION", "BOARDING", "entry", "VITALS")).toBe(false);
    expect(canStay("RECEPTION", "BOARDING", "orders")).toBe(false);
  });
});

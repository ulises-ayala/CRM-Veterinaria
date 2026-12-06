import { describe, expect, it } from "vitest";
import {
  DEFAULT_BUSINESS_HOURS,
  fromMinutes,
  gridBounds,
  hoursForDate,
  parseBusinessHours,
  serializeBusinessHours,
  suggestSlots,
  toMinutes,
} from "./business-hours";

const weekdayHours = { open: "09:00", close: "13:00" };

describe("parseBusinessHours", () => {
  it("sin dato o con JSON roto vuelve al horario por defecto", () => {
    expect(parseBusinessHours(null)).toEqual(DEFAULT_BUSINESS_HOURS);
    expect(parseBusinessHours("no es json")).toEqual(DEFAULT_BUSINESS_HOURS);
    expect(parseBusinessHours(JSON.stringify([1, 2]))).toEqual(DEFAULT_BUSINESS_HOURS);
  });
  it("rechaza un día que cierra antes de abrir", () => {
    const bad = DEFAULT_BUSINESS_HOURS.map((d, i) => (i === 1 ? { open: "18:00", close: "09:00" } : d));
    expect(parseBusinessHours(JSON.stringify(bad))).toEqual(DEFAULT_BUSINESS_HOURS);
    expect(() => serializeBusinessHours(bad)).toThrow();
  });
  it("ida y vuelta, y normaliza las horas", () => {
    const h = DEFAULT_BUSINESS_HOURS.map((d, i) => (i === 3 ? { open: "8:30", close: "17:15" } : d));
    const back = parseBusinessHours(JSON.stringify(h));
    expect(back[3]).toEqual({ open: "08:30", close: "17:15" });
    expect(parseBusinessHours(serializeBusinessHours(back))).toEqual(back);
  });
  it("el domingo está cerrado por defecto", () => {
    expect(DEFAULT_BUSINESS_HOURS[0]).toBeNull();
  });
});

describe("hoursForDate", () => {
  it("usa el día de la semana de la fecha", () => {
    // 2026-12-07 es lunes, 2026-12-06 domingo, 2026-12-05 sábado
    expect(hoursForDate(DEFAULT_BUSINESS_HOURS, "2026-12-07")).toEqual({ open: "09:00", close: "20:00" });
    expect(hoursForDate(DEFAULT_BUSINESS_HOURS, "2026-12-06")).toBeNull();
    expect(hoursForDate(DEFAULT_BUSINESS_HOURS, "2026-12-05")).toEqual({ open: "09:00", close: "13:00" });
    expect(hoursForDate(DEFAULT_BUSINESS_HOURS, "basura")).toBeNull();
  });
});

describe("minutos", () => {
  it("convierte ida y vuelta", () => {
    expect(toMinutes("09:30")).toBe(570);
    expect(fromMinutes(570)).toBe("09:30");
    expect(Number.isNaN(toMinutes("25:00"))).toBe(true);
  });
});

describe("suggestSlots", () => {
  it("propone cada 30 min dentro del horario y no pasa del cierre", () => {
    const s = suggestSlots(weekdayHours, { durationMin: 30, busy: [] });
    expect(s[0]).toBe(9 * 60);
    expect(s[s.length - 1]).toBe(12 * 60 + 30);
    expect(s).toHaveLength(8);
  });
  it("un turno largo no puede terminar después del cierre", () => {
    const s = suggestSlots(weekdayHours, { durationMin: 90, busy: [] });
    expect(s[s.length - 1]).toBe(11 * 60 + 30);
  });
  it("saca los horarios que se pisan con turnos ocupados (extremos que se tocan no pisan)", () => {
    const s = suggestSlots(weekdayHours, { durationMin: 30, busy: [{ start: 10 * 60, end: 11 * 60 }] });
    expect(s).not.toContain(10 * 60);
    expect(s).not.toContain(10 * 60 + 30);
    expect(s).toContain(9 * 60 + 30);
    expect(s).toContain(11 * 60);
  });
  it("descarta los horarios que ya pasaron", () => {
    const s = suggestSlots(weekdayHours, { durationMin: 30, busy: [], nowMin: 10 * 60 + 10 });
    expect(s[0]).toBe(10 * 60 + 30);
  });
  it("día cerrado: sin sugerencias (se agenda igual como sobreturno)", () => {
    expect(suggestSlots(null, { durationMin: 30, busy: [] })).toEqual([]);
  });
});

describe("gridBounds", () => {
  it("cubre el horario de los días mostrados", () => {
    expect(gridBounds(DEFAULT_BUSINESS_HOURS, ["2026-12-07"], [])).toEqual({ startHour: 9, endHour: 20 });
    expect(gridBounds(DEFAULT_BUSINESS_HOURS, ["2026-12-05"], [])).toEqual({ startHour: 9, endHour: 13 });
  });
  it("una semana toma el rango más amplio y un turno fuera de horario lo amplía", () => {
    expect(gridBounds(DEFAULT_BUSINESS_HOURS, ["2026-12-05", "2026-12-07"], [])).toEqual({ startHour: 9, endHour: 20 });
    expect(gridBounds(DEFAULT_BUSINESS_HOURS, ["2026-12-05"], [{ startMin: 7 * 60 + 30, durationMin: 30 }, { startMin: 21 * 60, durationMin: 60 }])).toEqual({ startHour: 7, endHour: 22 });
  });
  it("día cerrado y sin turnos: grilla por defecto de 9 a 20", () => {
    expect(gridBounds(DEFAULT_BUSINESS_HOURS, ["2026-12-06"], [])).toEqual({ startHour: 9, endHour: 20 });
  });
});

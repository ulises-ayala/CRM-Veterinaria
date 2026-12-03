import { describe, expect, it } from "vitest";
import { ageLabel } from "./age";
import { addDays, diffInDays, parseDateInput, toDateInput } from "./dates";
import { reminderUrgency } from "./reminders";
import { whatsappNumber } from "./format";

const d = (s: string) => parseDateInput(s)!;

describe("ageLabel", () => {
  it("años y meses", () => {
    expect(ageLabel(d("2023-01-10"), d("2026-03-12"))).toBe("3 años y 2 meses");
  });
  it("solo meses / solo años / semanas", () => {
    expect(ageLabel(d("2025-12-05"), d("2026-03-12"))).toBe("3 meses");
    expect(ageLabel(d("2024-03-12"), d("2026-03-12"))).toBe("2 años");
    expect(ageLabel(d("2026-02-26"), d("2026-03-12"))).toBe("2 semanas");
    expect(ageLabel(null)).toBeNull();
  });
});

describe("reminderUrgency", () => {
  const today = d("2026-03-12");
  it("vencido / próximo / futuro", () => {
    expect(reminderUrgency(d("2026-03-11"), today, 7)).toBe("OVERDUE");
    expect(reminderUrgency(d("2026-03-12"), today, 7)).toBe("SOON");
    expect(reminderUrgency(d("2026-03-19"), today, 7)).toBe("SOON");
    expect(reminderUrgency(d("2026-03-20"), today, 7)).toBe("FUTURE");
  });
});

describe("dates", () => {
  it("addDays / diffInDays / input", () => {
    const x = addDays(d("2026-03-12"), 365);
    expect(toDateInput(x)).toBe("2027-03-12");
    expect(diffInDays(x, d("2026-03-12"))).toBe(365);
    expect(parseDateInput("basura")).toBeNull();
  });
});

describe("whatsappNumber", () => {
  it("normaliza teléfonos argentinos", () => {
    expect(whatsappNumber("+54 9 11 5234-8812")).toBe("5491152348812");
    expect(whatsappNumber("011 15 5234-8812")).toBe("5491152348812");
    expect(whatsappNumber("11 5234 8812")).toBe("5491152348812");
    expect(whatsappNumber("")).toBeNull();
  });
});

import { assignLanes, overlaps } from "./appointments";

describe("agenda: carriles de turnos solapados", () => {
  it("overlaps: los extremos que se tocan no se pisan", () => {
    expect(overlaps(0, 30, 30, 60)).toBe(false);
    expect(overlaps(0, 30, 29, 60)).toBe(true);
  });
  it("turnos sin solapar usan un solo carril", () => {
    const m = assignLanes([{ id: "a", start: 600, end: 630 }, { id: "b", start: 630, end: 660 }]);
    expect(m.get("a")).toEqual({ lane: 0, lanes: 1 });
    expect(m.get("b")).toEqual({ lane: 0, lanes: 1 });
  });
  it("turnos que se pisan se reparten en carriles lado a lado", () => {
    const m = assignLanes([{ id: "a", start: 600, end: 660 }, { id: "b", start: 615, end: 645 }, { id: "c", start: 700, end: 730 }]);
    expect(m.get("a")).toEqual({ lane: 0, lanes: 2 });
    expect(m.get("b")).toEqual({ lane: 1, lanes: 2 });
    expect(m.get("c")).toEqual({ lane: 0, lanes: 1 });
  });
});

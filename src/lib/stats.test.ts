import { describe, expect, it } from "vitest";
import { agingBucket } from "./account-math";
import { parseDateInput } from "./dates";
import {
  dateFromAge,
  daysOverdue,
  deltaOf,
  inactivityCutoff,
  isInactive,
  lastMonthKeys,
  monthKey,
  monthLabel,
  monthsAgoStart,
  netLineCents,
  ratio,
  topWithOthers,
} from "./stats";

const d = (s: string) => parseDateInput(s)!;

describe("deltaOf", () => {
  it("calcula el porcentaje y la dirección", () => {
    expect(deltaOf(150, 100)).toEqual({ pct: 50, direction: "up" });
    expect(deltaOf(50, 100)).toEqual({ pct: -50, direction: "down" });
    expect(deltaOf(100, 100)).toEqual({ pct: 0, direction: "flat" });
  });

  it("sin base anterior no inventa un porcentaje", () => {
    expect(deltaOf(10, 0)).toEqual({ pct: null, direction: "up" });
    expect(deltaOf(0, 0)).toEqual({ pct: null, direction: "flat" });
  });
});

describe("topWithOthers", () => {
  const items = [
    { label: "Ramos Mejía", value: 10 },
    { label: "Haedo", value: 7 },
    { label: "Morón", value: 5 },
    { label: "Castelar", value: 2 },
    { label: "Liniers", value: 1 },
    { label: "Sin dato", value: 40 },
    { label: "Cero", value: 0 },
  ];

  it("deja los primeros N y suma el resto en Otros; 'Sin dato' va al final", () => {
    const out = topWithOthers(items, 2, { tail: ["Sin dato"] });
    expect(out).toEqual([
      { label: "Ramos Mejía", value: 10 },
      { label: "Haedo", value: 7 },
      { label: "Otros", value: 8 },
      { label: "Sin dato", value: 40 },
    ]);
  });

  it("no agrega Otros si todo entra", () => {
    expect(topWithOthers(items.slice(0, 3), 5).map((i) => i.label)).toEqual(["Ramos Mejía", "Haedo", "Morón"]);
  });

  it("ignora los valores en cero y devuelve vacío sin datos", () => {
    expect(topWithOthers([{ label: "A", value: 0 }], 3)).toEqual([]);
  });
});

describe("meses", () => {
  it("lastMonthKeys devuelve 12 meses terminando en el actual, cruzando el año", () => {
    const keys = lastMonthKeys(d("2026-03-15"), 12);
    expect(keys).toHaveLength(12);
    expect(keys[0]).toBe("2025-04");
    expect(keys[11]).toBe("2026-03");
  });

  it("monthsAgoStart es el día 1 del mes más viejo", () => {
    expect(monthKey(monthsAgoStart(d("2026-03-15"), 12))).toBe("2025-04");
    expect(monthsAgoStart(d("2026-03-15"), 12).getUTCDate()).toBe(1);
  });

  it("monthLabel abrevia y completa", () => {
    expect(monthLabel("2026-03")).toBe("mar 26");
    expect(monthLabel("2026-12", true)).toBe("diciembre de 2026");
  });
});

describe("inactividad", () => {
  it("el corte resta meses calendario y respeta fines de mes cortos", () => {
    expect(inactivityCutoff(d("2026-12-06"), 6).toISOString().slice(0, 10)).toBe("2026-06-06");
    expect(inactivityCutoff(d("2026-03-31"), 1).toISOString().slice(0, 10)).toBe("2026-02-28");
    expect(inactivityCutoff(d("2026-02-10"), 3).toISOString().slice(0, 10)).toBe("2025-11-10");
    expect(inactivityCutoff(d("2026-12-06"), 12).toISOString().slice(0, 10)).toBe("2025-12-06");
  });

  it("es inactivo si la última actividad es anterior al corte; el día del corte todavía cuenta como activo", () => {
    const cutoff = d("2026-06-06");
    expect(isInactive(d("2026-06-05"), d("2020-01-01"), cutoff)).toBe(true);
    expect(isInactive(d("2026-06-06"), d("2020-01-01"), cutoff)).toBe(false);
    expect(isInactive(d("2026-11-01"), d("2020-01-01"), cutoff)).toBe(false);
  });

  it("sin actividad nunca, cuenta desde el alta (un cliente recién cargado no es inactivo)", () => {
    const cutoff = d("2026-06-06");
    expect(isInactive(null, d("2026-11-30"), cutoff)).toBe(false);
    expect(isInactive(null, d("2025-01-10"), cutoff)).toBe(true);
  });
});

describe("antigüedad de deuda", () => {
  it("separa en tramos 0-30, 31-60, 61-90 y +90", () => {
    expect(agingBucket(0)).toBe("0-30");
    expect(agingBucket(30)).toBe("0-30");
    expect(agingBucket(31)).toBe("31-60");
    expect(agingBucket(60)).toBe("31-60");
    expect(agingBucket(61)).toBe("61-90");
    expect(agingBucket(90)).toBe("61-90");
    expect(agingBucket(91)).toBe("90+");
  });

  it("dateFromAge y daysOverdue son inversos", () => {
    const today = d("2026-12-06");
    expect(dateFromAge(today, 45).toISOString().slice(0, 10)).toBe("2026-10-22");
    expect(daysOverdue(d("2026-10-22"), today)).toBe(45);
    expect(daysOverdue(d("2027-01-01"), today)).toBe(0);
  });
});

describe("netLineCents", () => {
  it("prorratea el descuento global entre los renglones", () => {
    // subtotal 10.000, total 9.000 (10% off): un renglón de 4.000 queda en 3.600
    expect(netLineCents(4000, 10_000, 9000)).toBe(3600);
    expect(netLineCents(6000, 10_000, 9000)).toBe(5400);
  });

  it("sin descuento deja el importe igual", () => {
    expect(netLineCents(4000, 10_000, 10_000)).toBe(4000);
    expect(netLineCents(4000, 0, 0)).toBe(4000);
  });
});

describe("ratio", () => {
  it("evita dividir por cero", () => {
    expect(ratio(1, 4)).toBe(0.25);
    expect(ratio(1, 0)).toBe(0);
  });
});

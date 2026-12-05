import { describe, expect, it } from "vitest";
import { bucketLabels, monotonePath, niceRange, niceTicks, thinLabels } from "./charts";
import { parseDateInput } from "./dates";

describe("niceTicks", () => {
  it("elige pasos redondos que cubren el máximo", () => {
    expect(niceTicks(87_000_000)).toEqual({ ticks: [0, 30_000_000, 60_000_000, 90_000_000], max: 90_000_000 });
    expect(niceTicks(250)).toEqual({ ticks: [0, 100, 200, 300], max: 300 });
    const t = niceTicks(1234);
    expect(t.max).toBeGreaterThanOrEqual(1234);
    expect(t.ticks[0]).toBe(0);
  });
  it("tolera cero", () => {
    expect(niceTicks(0).max).toBeGreaterThan(0);
  });
});

describe("bucketLabels", () => {
  const d = (s: string) => parseDateInput(s)!;
  it("formatea por granularidad", () => {
    expect(bucketLabels(d("2026-12-04"), d("2026-12-04"), "day")).toEqual({ axis: "4 dic", full: "viernes 4 de diciembre" });
    expect(bucketLabels(d("2026-11-30"), d("2026-12-06"), "week").full).toBe("30 nov – 6 dic");
    expect(bucketLabels(d("2026-12-01"), d("2026-12-31"), "month").full).toBe("diciembre de 2026");
  });
});

describe('niceRange', () => {
  it('no arranca en cero y cubre los datos', () => {
    const r = niceRange(3.8, 4.4);
    expect(r.min).toBeGreaterThan(0);
    expect(r.min).toBeLessThanOrEqual(3.8);
    expect(r.max).toBeGreaterThanOrEqual(4.4);
    expect(r.ticks.length).toBeGreaterThanOrEqual(2);
  });
  it('tolera un solo valor', () => {
    const r = niceRange(30, 30);
    expect(r.min).toBeLessThan(30);
    expect(r.max).toBeGreaterThan(30);
  });
});

describe('monotonePath', () => {
  it('no se pasa de los datos (sin rebotes)', () => {
    const d = monotonePath([{ x: 0, y: 10 }, { x: 10, y: 10 }, { x: 20, y: 50 }, { x: 30, y: 50 }]);
    const ys = [...d.matchAll(/(-?[\d.]+) (-?[\d.]+)/g)].map((m) => Number(m[2]));
    expect(Math.min(...ys)).toBeGreaterThanOrEqual(10);
    expect(Math.max(...ys)).toBeLessThanOrEqual(50);
  });
  it('maneja 0, 1 y 2 puntos', () => {
    expect(monotonePath([])).toBe('');
    expect(monotonePath([{ x: 1, y: 2 }])).toBe('M1 2');
    expect(monotonePath([{ x: 1, y: 2 }, { x: 3, y: 4 }])).toBe('M1 2L3 4');
  });
});

describe('thinLabels', () => {
  it('evita solapes y conserva la última', () => {
    const items = [0, 10, 20, 60, 100, 105].map((x) => ({ x }));
    const out = thinLabels(items, 40);
    expect(out[out.length - 1].x).toBe(105);
    for (let i = 1; i < out.length; i++) expect(out[i].x - out[i - 1].x).toBeGreaterThanOrEqual(40);
  });
});

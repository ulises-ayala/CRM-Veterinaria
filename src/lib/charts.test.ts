import { describe, expect, it } from "vitest";
import { bucketLabels, niceTicks } from "./charts";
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

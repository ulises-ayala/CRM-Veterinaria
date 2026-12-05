import { describe, expect, it } from "vitest";
import { centsToInput, formatARS, formatARSCompact, formatARSWhole, parseAmountToCents, percentChange } from "./money";
import { enumerateBuckets, granularityFor, previousPeriod, rangeDays, resolvePeriod } from "./periods";
import { parseDateInput, toDateInput } from "./dates";

describe("formatARS", () => {
  it("formatea enteros sin decimales y con separador de miles", () => {
    expect(formatARS(2_500_000)).toBe("$ 25.000");
    expect(formatARS(0)).toBe("$ 0");
    expect(formatARS(123_456_700)).toBe("$ 1.234.567");
  });
  it("muestra centavos solo si hay", () => {
    expect(formatARS(2_500_050)).toBe("$ 25.000,50");
  });
  it("compacta para ejes", () => {
    expect(formatARSCompact(2_500_000)).toBe("$ 25 mil");
    expect(formatARSCompact(150_000_000)).toBe("$ 1,5 M");
    expect(formatARSCompact(80_000)).toBe("$ 800");
  });
});

describe("parseAmountToCents", () => {
  it.each([
    ["25000", 2_500_000],
    ["25.000", 2_500_000],
    ["25.000,50", 2_500_050],
    ["$ 25.000", 2_500_000],
    ["1.250.000", 125_000_000],
    ["1.250.000,5", 125_000_050],
    ["25000,5", 2_500_050],
    ["1,5", 150],
    ["1.5", 150],
    ["0,99", 99],
    ["25,000.50", 2_500_050],
  ])("%s → %d", (input, cents) => {
    expect(parseAmountToCents(input)).toBe(cents);
  });
  it.each(["", "abc", "-5", "1,2,3", "12,345", "1..5", "1.2.3"])("rechaza %j", (input) => {
    expect(parseAmountToCents(input)).toBeNull();
  });
  it("centsToInput es inverso de parse", () => {
    for (const c of [2_500_000, 2_500_050, 99, 125_000_000]) expect(parseAmountToCents(centsToInput(c))).toBe(c);
  });
});

describe("percentChange", () => {
  it("calcula con un decimal y devuelve null sin base", () => {
    expect(percentChange(150, 100)).toBe(50);
    expect(percentChange(90, 120)).toBe(-25);
    expect(percentChange(10, 0)).toBeNull();
  });
});

const d = (s: string) => parseDateInput(s)!;
const today = d("2026-12-04"); // viernes

describe("resolvePeriod", () => {
  it("presets", () => {
    const r = (p: Parameters<typeof resolvePeriod>[0]) => {
      const x = resolvePeriod(p, today);
      return [toDateInput(x.from), toDateInput(x.to)];
    };
    expect(r("today")).toEqual(["2026-12-04", "2026-12-04"]);
    expect(r("week")).toEqual(["2026-11-30", "2026-12-04"]);
    expect(r("month")).toEqual(["2026-12-01", "2026-12-04"]);
    expect(r("lastMonth")).toEqual(["2026-11-01", "2026-11-30"]);
    expect(r("6months")).toEqual(["2026-07-01", "2026-12-04"]);
  });
  it("custom ordena extremos invertidos y usa defaults inválidos", () => {
    const x = resolvePeriod("custom", today, { from: "2026-12-03", to: "2026-12-01" });
    expect([toDateInput(x.from), toDateInput(x.to)]).toEqual(["2026-12-01", "2026-12-03"]);
    const y = resolvePeriod("custom", today, { from: "basura" });
    expect(toDateInput(y.from)).toBe("2026-12-01");
  });
});

describe("previousPeriod", () => {
  const p = (a: string, b: string) => {
    const x = previousPeriod({ from: d(a), to: d(b) });
    return [toDateInput(x.from), toDateInput(x.to)];
  };
  it("mes en curso vs mismo tramo del mes anterior", () => {
    expect(p("2026-12-01", "2026-12-04")).toEqual(["2026-11-01", "2026-11-04"]);
    expect(p("2026-03-01", "2026-03-31")).toEqual(["2026-02-01", "2026-02-28"]);
  });
  it("otros rangos: tramo anterior de igual largo", () => {
    expect(p("2026-11-30", "2026-12-04")).toEqual(["2026-11-25", "2026-11-29"]);
    expect(p("2026-12-04", "2026-12-04")).toEqual(["2026-12-03", "2026-12-03"]);
  });
});

describe("granularidad y buckets", () => {
  it("elige según el largo", () => {
    expect(granularityFor({ from: d("2026-12-01"), to: d("2026-12-04") })).toBe("day");
    expect(granularityFor({ from: d("2026-07-01"), to: d("2026-12-04") })).toBe("week");
    expect(granularityFor({ from: d("2025-01-01"), to: d("2026-12-04") })).toBe("month");
  });
  it("buckets semanales cubren el rango sin huecos ni solapes", () => {
    const range = { from: d("2026-11-25"), to: d("2026-12-10") };
    const b = enumerateBuckets(range, "week");
    expect(b.map((x) => [toDateInput(x.start), toDateInput(x.end)])).toEqual([
      ["2026-11-25", "2026-11-29"],
      ["2026-11-30", "2026-12-06"],
      ["2026-12-07", "2026-12-10"],
    ]);
    expect(b.reduce((n, x) => n + rangeDays({ from: x.start, to: x.end }), 0)).toBe(rangeDays(range));
  });
  it("buckets mensuales", () => {
    const b = enumerateBuckets({ from: d("2026-01-15"), to: d("2026-03-10") }, "month");
    expect(b.map((x) => toDateInput(x.end))).toEqual(["2026-01-31", "2026-02-28", "2026-03-10"]);
  });
});

describe("formatARSWhole", () => {
  it("redondea a pesos enteros", () => {
    expect(formatARSWhole(547_498_312)).toBe(formatARS(547_498_300));
    expect(formatARSWhole(150)).toBe(formatARS(200));
    expect(formatARSWhole(2_500_000)).toBe("$ 25.000");
  });
});

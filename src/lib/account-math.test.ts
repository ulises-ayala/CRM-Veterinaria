import { describe, expect, it } from "vitest";
import { ageDebts, agingBucket, allocateFifo, buildLedger, economicPosition, expectedCash, splitLinesByAllocation } from "./account-math";

describe("allocateFifo", () => {
  it("paga primero la deuda más vieja y desborda a la siguiente", () => {
    expect(allocateFifo([10_000, 5_000, 8_000], 12_000)).toEqual({ allocations: [10_000, 2_000, 0], remaining: 0 });
  });
  it("saldar todo deja las asignaciones iguales a las deudas", () => {
    expect(allocateFifo([300, 700], 1000)).toEqual({ allocations: [300, 700], remaining: 0 });
  });
  it("informa lo que sobra si se paga de más", () => {
    expect(allocateFifo([300, 700], 1500).remaining).toBe(500);
  });
  it("ignora saldos en cero o negativos y pagos en cero", () => {
    expect(allocateFifo([0, -5, 400], 100)).toEqual({ allocations: [0, 0, 100], remaining: 0 });
    expect(allocateFifo([400], 0)).toEqual({ allocations: [0], remaining: 0 });
  });
  it("conserva exactamente los centavos", () => {
    const { allocations } = allocateFifo([3333, 3333, 3334], 5001);
    expect(allocations).toEqual([3333, 1668, 0]);
    expect(allocations.reduce((a, b) => a + b, 0)).toBe(5001);
  });
});

describe("splitLinesByAllocation", () => {
  it("reparte los medios de pago entre las deudas en orden y conserva la suma", () => {
    const out = splitLinesByAllocation(
      [{ method: "CASH", amountCents: 7_000 }, { method: "TRANSFER", amountCents: 5_000 }],
      [10_000, 2_000],
    );
    expect(out).toEqual([
      [{ method: "CASH", amountCents: 7_000 }, { method: "TRANSFER", amountCents: 3_000 }],
      [{ method: "TRANSFER", amountCents: 2_000 }],
    ]);
  });
  it("no toca el arreglo original", () => {
    const lines = [{ method: "CASH", amountCents: 100 }];
    splitLinesByAllocation(lines, [60, 40]);
    expect(lines[0].amountCents).toBe(100);
  });
  it("una deuda sin asignación queda vacía", () => {
    expect(splitLinesByAllocation([{ method: "CASH", amountCents: 50 }], [50, 0])).toEqual([[{ method: "CASH", amountCents: 50 }], []]);
  });
});

describe("agingBucket", () => {
  it.each([
    [0, "0-30"],
    [30, "0-30"],
    [31, "31-60"],
    [60, "31-60"],
    [61, "61-90"],
    [90, "61-90"],
    [91, "90+"],
    [400, "90+"],
  ])("%i días → %s", (days, bucket) => {
    expect(agingBucket(days)).toBe(bucket);
  });
  it("ageDebts suma por tramo y salta lo que no es deuda", () => {
    expect(ageDebts([{ amountCents: 100, days: 5 }, { amountCents: 50, days: 30 }, { amountCents: 70, days: 45 }, { amountCents: 0, days: 200 }, { amountCents: 9, days: 120 }])).toEqual({
      "0-30": 150,
      "31-60": 70,
      "61-90": 0,
      "90+": 9,
    });
  });
});

describe("buildLedger", () => {
  const d = (n: number) => new Date(Date.UTC(2026, 0, n, 12));
  it("calcula el saldo corrido y ordena por fecha", () => {
    const rows = buildLedger([
      { id: "p1", date: d(10), kind: "CREDIT" as const, amountCents: 3_000 },
      { id: "s1", date: d(2), kind: "DEBIT" as const, amountCents: 10_000 },
      { id: "s2", date: d(5), kind: "DEBIT" as const, amountCents: 4_000 },
    ]);
    expect(rows.map((r) => r.id)).toEqual(["s1", "s2", "p1"]);
    expect(rows.map((r) => r.balanceCents)).toEqual([10_000, 14_000, 11_000]);
  });
  it("a igual fecha el débito va antes que el crédito (el saldo nunca queda negativo por el orden)", () => {
    const rows = buildLedger([
      { id: "pay", date: d(3), kind: "CREDIT" as const, amountCents: 500 },
      { id: "buy", date: d(3), kind: "DEBIT" as const, amountCents: 500 },
    ]);
    expect(rows.map((r) => r.id)).toEqual(["buy", "pay"]);
    expect(rows.every((r) => r.balanceCents >= 0)).toBe(true);
  });
});

describe("caja y posición", () => {
  it("efectivo esperado = fondo + cobros - egresos", () => {
    expect(expectedCash(20_000, 150_000, 35_000)).toBe(135_000);
  });
  it("posición = resultado + a cobrar - a pagar; el stock va aparte", () => {
    expect(economicPosition({ resultCents: 1_000, receivableCents: 500, payableCents: 300, stockCents: 2_000 })).toEqual({ baseCents: 1_200, withStockCents: 3_200 });
    expect(economicPosition({ resultCents: -1_000, receivableCents: 0, payableCents: 300, stockCents: 0 }).baseCents).toBe(-1_300);
  });
});

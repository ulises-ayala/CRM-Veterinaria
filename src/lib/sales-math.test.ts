import { describe, expect, it } from "vitest";
import {
  allocateByWeights,
  computeTotals,
  formatQty,
  formatSaleNumber,
  isLowStock,
  lineAmount,
  lineTotal,
  manualDiscountPct,
  marginPct,
  parseQty,
  planPaymentRows,
  priceFromMargin,
  promoPrice,
  qtyToInput,
  stockValue,
} from "./sales-math";

describe("cantidades fraccionadas", () => {
  it("parsea coma, punto y enteros", () => {
    expect(parseQty("1,5")).toBe(1500);
    expect(parseQty("0.250")).toBe(250);
    expect(parseQty("2")).toBe(2000);
    expect(parseQty(" 0,001 ")).toBe(1);
  });
  it("rechaza cero, negativos, texto y más de 3 decimales", () => {
    for (const bad of ["0", "0,000", "-1", "abc", "1,2345", "", "1,,5"]) expect(parseQty(bad)).toBeNull();
  });
  it("va y vuelve sin perder nada", () => {
    for (const m of [1, 250, 1500, 2000, 12_345, 999_999]) expect(parseQty(qtyToInput(m))).toBe(m);
    expect(formatQty(1500, "kg")).toBe("1,5 kg");
    expect(formatQty(3000, "u")).toBe("3");
  });
  it("el stock fraccionado no acumula error de punto flotante", () => {
    // 0,1 × 3 en flotante es 0.30000000000000004; en milésimas es exacto
    let stock = 0;
    for (let i = 0; i < 3; i++) stock += parseQty("0,1")!;
    expect(stock).toBe(300);
    // 20 kg - 19,999 kg = 1 g
    expect(parseQty("20")! - parseQty("19,999")!).toBe(1);
  });
});

describe("importes", () => {
  it("renglón = precio × cantidad, redondeado al centavo", () => {
    expect(lineAmount(1_250_00, 1000)).toBe(1_250_00);
    expect(lineAmount(1_250_00, 1500)).toBe(1_875_00);
    expect(lineAmount(333, 333)).toBe(111); // 110,889 → 111
    expect(lineAmount(5, 500)).toBe(3); // 2,5 → 3 (mitad hacia arriba)
    expect(lineAmount(10_000_000_000, 100_000_000)).toBe(1_000_000_000_000_000); // sin desbordar
  });
  it("promo y descuento de renglón", () => {
    expect(promoPrice(10_000, 15)).toBe(8_500);
    expect(promoPrice(10_000, 0)).toBe(10_000);
    expect(promoPrice(10_000, 150)).toBe(0);
    expect(lineTotal(10_000, 2000, 10)).toBe(18_000);
  });
  it("margen y precio sugerido", () => {
    expect(marginPct(10_000, 15_000)).toBe(50);
    expect(marginPct(0, 15_000)).toBeNull();
    expect(priceFromMargin(12_345_00, 40)).toBe(17_283_00);
  });
  it("stock valorizado y alerta de stock bajo", () => {
    expect(stockValue(2500, 4_000_00)).toBe(10_000_00);
    expect(stockValue(-3000, 4_000_00)).toBe(0);
    expect(isLowStock(2000, 3000)).toBe(true);
    expect(isLowStock(3000, 3000)).toBe(true);
    expect(isLowStock(3001, 3000)).toBe(false);
    expect(isLowStock(0, 0)).toBe(false);
    expect(isLowStock(0, 3000, false)).toBe(false);
  });
  it("número de comprobante", () => {
    expect(formatSaleNumber(12)).toBe("N° 0012");
  });
});

describe("allocateByWeights (mayor resto)", () => {
  it("la suma da exacto y respeta proporciones", () => {
    expect(allocateByWeights(100, [1, 1, 1])).toEqual([34, 33, 33]);
    expect(allocateByWeights(10, [3, 7])).toEqual([3, 7]);
    for (const [amt, w] of [[999_99, [1, 2, 3, 4]], [1, [5, 5, 5]], [7, [0, 1, 0, 2]], [100_000_01, [33, 33, 34]]] as const) {
      const out = allocateByWeights(amt, [...w]);
      expect(out.reduce((n, v) => n + v, 0)).toBe(amt);
      out.forEach((v, i) => { if (w[i] === 0) expect(v).toBe(0); });
    }
  });
  it("sin pesos o monto 0 no reparte nada", () => {
    expect(allocateByWeights(50, [0, 0])).toEqual([0, 0]);
    expect(allocateByWeights(0, [1, 2])).toEqual([0, 0]);
  });
});

describe("computeTotals", () => {
  const lines = [
    { qtyMilli: 1000, unitPriceCents: 100_00, paymentCategory: "PETSHOP" },
    { qtyMilli: 1500, unitPriceCents: 200_00, discountPct: 10, paymentCategory: "MEDICATION" },
    { qtyMilli: 1000, unitPriceCents: 50_00, paymentCategory: "CONSULTATION" },
  ];
  it("suma renglones con su descuento", () => {
    const t = computeTotals(lines);
    expect(t.subtotalCents).toBe(100_00 + 270_00 + 50_00);
    expect(t.totalCents).toBe(t.subtotalCents);
    expect(t.baseCents).toBe(100_00 + 300_00 + 50_00);
  });
  it("el descuento global en % se reparte entre renglones y las categorías suman el total", () => {
    const t = computeTotals(lines, { mode: "PCT", value: 7 });
    expect(t.discountCents).toBe(Math.round((420_00 * 7) / 100));
    expect(t.netLineCents.reduce((n, v) => n + v, 0)).toBe(t.totalCents);
    expect(Object.values(t.byCategory).reduce((n, v) => n + v, 0)).toBe(t.totalCents);
  });
  it("el descuento en monto no puede superar el subtotal", () => {
    const t = computeTotals(lines, { mode: "AMOUNT", value: 9_999_99 });
    expect(t.totalCents).toBe(0);
  });
  it("mide el descuento manual total", () => {
    const t = computeTotals(lines, { mode: "PCT", value: 10 });
    const pct = manualDiscountPct(t.baseCents, t.totalCents);
    expect(pct).toBeGreaterThan(10);
    expect(pct).toBeLessThan(20);
    expect(manualDiscountPct(0, 0)).toBe(0);
  });
});

describe("planPaymentRows", () => {
  const caps = { PETSHOP: 700_00, MEDICATION: 200_01, CONSULTATION: 99_99 };
  const sumBy = (rows: ReturnType<typeof planPaymentRows>, key: "method" | "category") => {
    const o: Record<string, number> = {};
    for (const r of rows) o[r[key]] = (o[r[key]] ?? 0) + r.amountCents;
    return o;
  };
  it("cobro total en dos medios: exacto por medio y por categoría", () => {
    const rows = planPaymentRows([{ method: "CASH", amountCents: 333_33 }, { method: "DEBIT", amountCents: 666_67 }], caps);
    expect(sumBy(rows, "method")).toEqual({ CASH: 333_33, DEBIT: 666_67 });
    expect(sumBy(rows, "category")).toEqual(caps);
  });
  it("cobro parcial: las categorías reciben su parte proporcional y suman lo cobrado", () => {
    const rows = planPaymentRows([{ method: "TRANSFER", amountCents: 500_00 }], caps);
    const byCat = sumBy(rows, "category");
    expect(Object.values(byCat).reduce((n, v) => n + v, 0)).toBe(500_00);
    expect(byCat.PETSHOP).toBeGreaterThan(byCat.MEDICATION);
    for (const c of Object.keys(byCat)) expect(byCat[c]).toBeLessThanOrEqual(caps[c as keyof typeof caps]);
  });
  it("muchos medios y montos impares nunca pierden ni inventan centavos", () => {
    const lines = [1, 7, 13, 101, 3].map((n, i) => ({ method: ["CASH", "DEBIT", "CREDIT", "TRANSFER", "MERCADOPAGO"][i], amountCents: n * 37 }));
    const total = lines.reduce((n, l) => n + l.amountCents, 0);
    const rows = planPaymentRows(lines, { A: 3000, B: 17, C: 2333 });
    expect(rows.reduce((n, r) => n + r.amountCents, 0)).toBe(total);
    for (const l of lines) expect(sumBy(rows, "method")[l.method]).toBe(l.amountCents);
    expect(rows.every((r) => r.amountCents > 0)).toBe(true);
  });
  it("cobrar de más es un error", () => {
    expect(() => planPaymentRows([{ method: "CASH", amountCents: 1_000_00 }], { A: 500_00 })).toThrow(RangeError);
  });
  it("sin cobro no hay filas", () => {
    expect(planPaymentRows([], caps)).toEqual([]);
    expect(planPaymentRows([{ method: "CASH", amountCents: 0 }], caps)).toEqual([]);
  });
});

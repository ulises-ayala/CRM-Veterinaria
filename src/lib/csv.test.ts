import { describe, expect, it } from "vitest";
import { csvDate, csvEscape, csvFilename, csvMoney, toCsv } from "./csv";

describe("csvEscape", () => {
  it("deja el texto simple tal cual", () => {
    expect(csvEscape("Firulais")).toBe("Firulais");
    expect(csvEscape(null)).toBe("");
    expect(csvEscape(undefined)).toBe("");
  });

  it("entrecomilla separador, comillas y saltos de línea", () => {
    expect(csvEscape("a;b")).toBe('"a;b"');
    expect(csvEscape('dijo "hola"')).toBe('"dijo ""hola"""');
    expect(csvEscape("línea 1\nlínea 2")).toBe('"línea 1\nlínea 2"');
    expect(csvEscape("a\r\nb")).toBe('"a\r\nb"');
  });

  it("no entrecomilla la coma (el separador es ;)", () => {
    expect(csvEscape("Pérez, Ana")).toBe("Pérez, Ana");
  });

  it("escribe los números con coma decimal", () => {
    expect(csvEscape(1234.5)).toBe("1234,5");
    expect(csvEscape(0)).toBe("0");
    expect(csvEscape(Number.NaN)).toBe("");
  });

  it("neutraliza fórmulas de Excel en los textos", () => {
    expect(csvEscape("=SUMA(A1:A2)")).toBe("'=SUMA(A1:A2)");
    expect(csvEscape("+54 9 11 5555")).toBe("'+54 9 11 5555");
    expect(csvEscape("@cmd")).toBe("'@cmd");
    // un número negativo real no es texto: sigue siendo número
    expect(csvEscape(-5)).toBe("-5");
  });
});

describe("toCsv", () => {
  it("arma BOM + encabezado + filas con CRLF y ;", () => {
    const out = toCsv(["Nombre", "Monto"], [["Ana", 10.5], ["Luis; hijo", null]]);
    expect(out.charCodeAt(0)).toBe(0xfeff);
    expect(out.slice(1)).toBe('Nombre;Monto\r\nAna;10,5\r\n"Luis; hijo";\r\n');
  });

  it("sin filas deja solo el encabezado", () => {
    expect(toCsv(["A", "B"], []).slice(1)).toBe("A;B\r\n");
  });
});

describe("helpers", () => {
  it("csvMoney pasa centavos a pesos", () => {
    expect(csvMoney(123_456)).toBe(1234.56);
    expect(csvMoney(0)).toBe(0);
  });

  it("csvDate pasa yyyy-MM-dd a dd/MM/yyyy", () => {
    expect(csvDate("2026-03-09")).toBe("09/03/2026");
    expect(csvDate("sin fecha")).toBe("sin fecha");
  });

  it("csvFilename saca acentos y símbolos", () => {
    expect(csvFilename("Bitácora de visitas", "2026-12-06")).toBe("bitacora-de-visitas-2026-12-06.csv");
    expect(csvFilename("¿¿??", "2026-12-06")).toBe("reporte-2026-12-06.csv");
  });
});

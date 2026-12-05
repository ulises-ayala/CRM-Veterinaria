import { describe, expect, it } from "vitest";
import { eventMatches, foldText, matchesTerm, splitHighlight } from "./history-search";

describe("búsqueda en la historia clínica", () => {
  it("ignora tildes y mayúsculas", () => {
    expect(foldText("Otitis ÁÉÍ ñ")).toBe("otitis aei n");
    expect(matchesTerm(["Consulta por OTITIS externa"], "otitís")).toBe(true);
  });
  it("exige todas las palabras (en cualquier campo)", () => {
    expect(matchesTerm(["Análisis de sangre", "hemograma normal"], "sangre hemograma")).toBe(true);
    expect(matchesTerm(["Análisis de sangre"], "sangre orina")).toBe(false);
    expect(matchesTerm(["x"], "   ")).toBe(true);
  });
  it("busca en notas, tipo, lote, profesional y nombres de adjuntos", () => {
    const e = { typeName: "Ecografía", notes: "Control de gestación", batch: null, staffName: "Dra. Paz", attachmentNames: ["eco-abdominal.pdf"] };
    expect(eventMatches(e, "gestacion")).toBe(true);
    expect(eventMatches(e, "abdominal")).toBe(true);
    expect(eventMatches(e, "paz")).toBe(true);
    expect(eventMatches(e, "otitis")).toBe(false);
  });
  it("resalta por posición, también con tildes, y junta rangos pegados", () => {
    const parts = splitHighlight("Otítis externa. otitis media", "otitis");
    expect(parts.filter((p) => p.match).map((p) => p.text)).toEqual(["Otítis", "otitis"]);
    expect(parts.map((p) => p.text).join("")).toBe("Otítis externa. otitis media");
    expect(splitHighlight("sin coincidencias", "zzz")).toEqual([{ text: "sin coincidencias", match: false }]);
    expect(splitHighlight("abcabc", "abc ab").filter((p) => p.match).map((p) => p.text)).toEqual(["abcabc"]);
  });
});

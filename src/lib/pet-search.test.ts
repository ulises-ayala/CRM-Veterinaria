import { describe, expect, it } from "vitest";
import { advancedCount, birthRangeForAge, buildPetWhere, parsePetFilters } from "./pet-search";
import { parseDateInput } from "./dates";

const today = parseDateInput("2026-12-04")!;

describe("parsePetFilters", () => {
  it("lee la URL y descarta valores inválidos", () => {
    const f = parsePetFilters({ species: "DOG", sex: "XX", castrado: "1", adoptado: "0", edadMin: "2", edadMax: "abc", dueno: " Pérez ", chip: "9810" });
    expect(f).toMatchObject({ species: "DOG", sex: undefined, neutered: true, adopted: false, ageMin: 2, ageMax: undefined, ownerName: "Pérez", microchip: "9810" });
    expect(parsePetFilters({ species: "DRAGON" }).species).toBeUndefined();
  });
  it("ordena el rango de edad si viene al revés y cuenta filtros avanzados", () => {
    const f = parsePetFilters({ edadMin: "8", edadMax: "3", color: "negro" });
    expect([f.ageMin, f.ageMax]).toEqual([3, 8]);
    expect(advancedCount(f)).toBe(3);
    expect(advancedCount(parsePetFilters({ species: "CAT" }))).toBe(0);
  });
});

describe("rango de edad → nacimiento", () => {
  it("2 a 3 años cumplidos", () => {
    const r = birthRangeForAge(2, 3, today)!;
    expect(r.lte).toEqual(parseDateInput("2024-12-04"));
    expect(r.gt).toEqual(parseDateInput("2022-12-04"));
  });
  it("sin edad no filtra", () => {
    expect(birthRangeForAge(undefined, undefined, today)).toBeUndefined();
  });
});

describe("buildPetWhere", () => {
  it("siempre filtra por clínica y arma el AND de dueño", () => {
    const w = buildPetWhere("c1", { ownerName: "ana gomez", ownerAddress: "Mitre", adopted: true }, today);
    expect(w.clinicId).toBe("c1");
    const text = JSON.stringify(w);
    expect(text).toContain('"adopted":true');
    expect(text).toContain('"address":{"contains":"Mitre","mode":"insensitive"}');
    expect(text).toContain('"clinicId":"c1"'); // también dentro del filtro de dueño
  });
  it("sin filtros es solo la clínica", () => {
    expect(buildPetWhere("c1", {}, today)).toEqual({ clinicId: "c1" });
  });
});

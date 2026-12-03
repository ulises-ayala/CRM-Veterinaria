import { describe, expect, it } from "vitest";
import { greeting, petStatus } from "./portal-copy";
import { addDays, parseDateInput } from "./dates";

const today = parseDateInput("2026-06-10")!;

describe("petStatus", () => {
  it("vencido tiene prioridad y es cálido", () => {
    const s = petStatus("Luna", [{ title: "Antirrábica", dueDate: addDays(today, -3) }, { title: "Triple", dueDate: addDays(today, 2) }], today, 7);
    expect(s.tone).toBe("danger");
    expect(s.headline).toContain("A Luna le toca: Antirrábica");
  });
  it("por vencer dentro de la ventana", () => {
    const s = petStatus("Luna", [{ title: "Triple", dueDate: addDays(today, 5) }], today, 7);
    expect(s.tone).toBe("warn");
    expect(s.detail).toContain("dentro de 5 días");
  });
  it("al día cuando lo próximo es lejano o no hay nada", () => {
    expect(petStatus("Luna", [{ title: "Triple", dueDate: addDays(today, 90) }], today, 7).tone).toBe("ok");
    expect(petStatus("Luna", [], today, 7).headline).toBe("Luna está al día");
  });
});

describe("greeting", () => {
  it("según la hora", () => {
    expect(greeting("Ana", 9)).toBe("Buen día, Ana");
    expect(greeting("Ana", 15)).toBe("Buenas tardes, Ana");
    expect(greeting("Ana", 22)).toBe("Buenas noches, Ana");
  });
});

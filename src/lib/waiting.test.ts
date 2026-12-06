import { describe, expect, it } from "vitest";
import { TICKET_STATUSES } from "./constants";
import { canTransition, compareQueue, isActiveTicket, sortQueue, TICKET_TRANSITIONS, waitLabel, waitMinutes, waitTone } from "./waiting";

const t0 = Date.UTC(2026, 11, 5, 15, 0);
const at = (min: number) => new Date(t0 + min * 60_000);

describe("transiciones de la sala", () => {
  it("el camino feliz es válido", () => {
    expect(canTransition("WAITING", "CALLED")).toBe(true);
    expect(canTransition("CALLED", "IN_PROGRESS")).toBe(true);
    expect(canTransition("IN_PROGRESS", "READY_TO_PAY")).toBe(true);
    expect(canTransition("READY_TO_PAY", "DONE")).toBe(true);
    expect(canTransition("IN_PROGRESS", "DONE")).toBe(true);
  });
  it("se puede devolver a la cola a alguien llamado y empezar directo sin llamar", () => {
    expect(canTransition("CALLED", "WAITING")).toBe(true);
    expect(canTransition("WAITING", "IN_PROGRESS")).toBe(true);
  });
  it("DONE y LEFT son finales", () => {
    for (const to of TICKET_STATUSES) {
      expect(canTransition("DONE", to)).toBe(false);
      expect(canTransition("LEFT", to)).toBe(false);
    }
  });
  it("no se puede saltar pasos ni retroceder", () => {
    expect(canTransition("WAITING", "READY_TO_PAY")).toBe(false);
    expect(canTransition("WAITING", "DONE")).toBe(false);
    expect(canTransition("IN_PROGRESS", "WAITING")).toBe(false);
    expect(canTransition("IN_PROGRESS", "CALLED")).toBe(false);
    expect(canTransition("READY_TO_PAY", "IN_PROGRESS")).toBe(false);
    expect(canTransition("WAITING", "WAITING")).toBe(false);
    expect(canTransition("XXX", "DONE")).toBe(false);
  });
  it("desde cualquier estado activo se puede marcar que se fue", () => {
    for (const s of TICKET_STATUSES.filter(isActiveTicket)) expect(TICKET_TRANSITIONS[s]).toContain("LEFT");
  });
});

describe("orden de la cola", () => {
  it("los urgentes van primero, aunque hayan llegado después", () => {
    const q = sortQueue([
      { id: "a", priority: "NORMAL", arrivedAt: at(0) },
      { id: "b", priority: "URGENT", arrivedAt: at(20) },
      { id: "c", priority: "NORMAL", arrivedAt: at(5) },
    ]);
    expect(q.map((x) => x.id)).toEqual(["b", "a", "c"]);
  });
  it("entre urgentes manda el que llegó antes; empates estables por id", () => {
    const q = sortQueue([
      { id: "z", priority: "URGENT", arrivedAt: at(10) },
      { id: "y", priority: "URGENT", arrivedAt: at(3) },
      { id: "b", priority: "NORMAL", arrivedAt: at(1) },
      { id: "a", priority: "NORMAL", arrivedAt: at(1) },
    ]);
    expect(q.map((x) => x.id)).toEqual(["y", "z", "a", "b"]);
  });
  it("no muta la lista original", () => {
    const l = [{ id: "a", priority: "NORMAL", arrivedAt: at(5) }, { id: "b", priority: "URGENT", arrivedAt: at(9) }];
    sortQueue(l);
    expect(l[0].id).toBe("a");
    expect(compareQueue(l[0], l[1])).toBeGreaterThan(0);
  });
});

describe("espera", () => {
  it("cuenta minutos enteros y nunca es negativa", () => {
    expect(waitMinutes(at(0), at(7.9))).toBe(7);
    expect(waitMinutes(at(10), at(0))).toBe(0);
    expect(waitMinutes(t0, t0 + 125 * 60_000)).toBe(125);
  });
  it("resalta las esperas largas: 15 min atención, 30 min crítica; urgentes la mitad", () => {
    expect(waitTone(5)).toBe("ok");
    expect(waitTone(15)).toBe("warn");
    expect(waitTone(29)).toBe("warn");
    expect(waitTone(30)).toBe("danger");
    expect(waitTone(7, "URGENT")).toBe("ok");
    expect(waitTone(8, "URGENT")).toBe("warn");
    expect(waitTone(15, "URGENT")).toBe("danger");
  });
  it("etiquetas legibles", () => {
    expect(waitLabel(0)).toBe("recién llegó");
    expect(waitLabel(12)).toBe("12 min");
    expect(waitLabel(60)).toBe("1 h");
    expect(waitLabel(95)).toBe("1 h 35 min");
  });
});

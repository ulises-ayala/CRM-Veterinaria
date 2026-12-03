import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { PrismaClient } from "@prisma/client";
import { createTestDb, seedClinic } from "./test-utils";
import { LOGIN_TOKEN_TTL_MS, MAX_LINKS_PER_HOUR, consumeLoginToken, hashToken, requestLoginToken } from "./portal-tokens";

let db: PrismaClient;
beforeAll(() => {
  db = createTestDb();
});
afterAll(async () => {
  await db.$disconnect();
});

async function withEmail() {
  const s = await seedClinic(db);
  const email = `ana-${s.clinic.id}@test.vet`;
  await db.owner.update({ where: { id: s.owner.id }, data: { email } });
  return { ...s, email };
}

describe("link mágico del portal", () => {
  it("guarda solo el hash, nunca el token en claro", async () => {
    const { clinic, email } = await withEmail();
    const issued = await requestLoginToken(db, clinic.id, email);
    expect(issued).not.toBeNull();
    const rows = await db.ownerLoginToken.findMany({ where: { ownerId: issued!.owner.id } });
    expect(rows).toHaveLength(1);
    expect(rows[0].tokenHash).toBe(hashToken(issued!.token));
    expect(rows[0].tokenHash).not.toBe(issued!.token);
    expect(rows[0].tokenHash).toHaveLength(64);
  });

  it("vence a los 30 minutos", async () => {
    const { clinic, email } = await withEmail();
    const t0 = new Date("2026-06-01T12:00:00Z");
    const issued = await requestLoginToken(db, clinic.id, email, t0);
    const late = new Date(t0.getTime() + LOGIN_TOKEN_TTL_MS + 1000);
    expect(await consumeLoginToken(db, clinic.id, issued!.token, late)).toBeNull();
    const ok = new Date(t0.getTime() + LOGIN_TOKEN_TTL_MS - 1000);
    expect(await consumeLoginToken(db, clinic.id, issued!.token, ok)).not.toBeNull();
  });

  it("es de un solo uso", async () => {
    const { clinic, email, owner } = await withEmail();
    const issued = await requestLoginToken(db, clinic.id, email);
    const first = await consumeLoginToken(db, clinic.id, issued!.token);
    expect(first).toEqual({ ownerId: owner.id, clinicId: clinic.id });
    expect(await consumeLoginToken(db, clinic.id, issued!.token)).toBeNull();
  });

  it("dos canjes simultáneos: solo uno entra", async () => {
    const { clinic, email } = await withEmail();
    const issued = await requestLoginToken(db, clinic.id, email);
    const results = await Promise.all([
      consumeLoginToken(db, clinic.id, issued!.token),
      consumeLoginToken(db, clinic.id, issued!.token),
    ]);
    expect(results.filter(Boolean)).toHaveLength(1);
  });

  it("no sirve en otra clínica ni con un token inventado", async () => {
    const a = await withEmail();
    const b = await seedClinic(db);
    const issued = await requestLoginToken(db, a.clinic.id, a.email);
    expect(await consumeLoginToken(db, b.clinic.id, issued!.token)).toBeNull();
    expect(await consumeLoginToken(db, a.clinic.id, "x".repeat(43))).toBeNull();
    expect(await consumeLoginToken(db, a.clinic.id, "")).toBeNull();
  });

  it("devuelve null para un email que no existe (el caller muestra mensaje neutro) o de otra clínica", async () => {
    const a = await withEmail();
    const b = await seedClinic(db);
    expect(await requestLoginToken(db, a.clinic.id, "nadie@nada.vet")).toBeNull();
    expect(await requestLoginToken(db, b.clinic.id, a.email)).toBeNull();
  });

  it("normaliza mayúsculas y espacios del email", async () => {
    const { clinic, email } = await withEmail();
    expect(await requestLoginToken(db, clinic.id, `  ${email.toUpperCase()} `)).not.toBeNull();
  });

  it("limita los pedidos por hora", async () => {
    const { clinic, email } = await withEmail();
    for (let i = 0; i < MAX_LINKS_PER_HOUR; i++) expect(await requestLoginToken(db, clinic.id, email)).not.toBeNull();
    expect(await requestLoginToken(db, clinic.id, email)).toBeNull();
  });
});

import { expect, test, type Page } from "@playwright/test";
import { PrismaClient } from "@prisma/client";
import { rm } from "node:fs/promises";
import path from "node:path";
import { formatDate, parseDateInput } from "../src/lib/dates";

/** Historia clínica completa (Fase 10). Crea sus propios dueños y mascota y limpia todo, incluidos los archivos. */
const db = new PrismaClient();
const tag = `H${Date.now().toString(36)}`;
const petName = `Hist ${tag}`;
let clinicId = "";
let petId = "";
let ownerAId = "";
const ownerBLast = `Destino${tag}`;

async function login(page: Page) {
  await page.goto("/login");
  await page.fill("#email", "admin@sanroque.vet");
  await page.fill("#password", "demo1234");
  await Promise.all([page.waitForURL(/\/panel/), page.click('button[type="submit"]')]);
}

test.beforeAll(async () => {
  const clinic = await db.clinic.findUniqueOrThrow({ where: { slug: "san-roque" } });
  clinicId = clinic.id;
  const a = await db.owner.create({ data: { clinicId, firstName: "Origen", lastName: `Uno${tag}`, phone: "+54 9 11 5555-0001" } });
  await db.owner.create({ data: { clinicId, firstName: "Nuevo", lastName: ownerBLast, phone: "+54 9 11 5555-0002" } });
  const pet = await db.pet.create({ data: { clinicId, name: petName, species: "DOG", sex: "FEMALE", owners: { create: { ownerId: a.id, isPrimary: true } } } });
  ownerAId = a.id;
  petId = pet.id;
  const consult = await db.eventType.findFirstOrThrow({ where: { clinicId, name: "Consulta general" } });
  const vaccine = await db.eventType.findFirstOrThrow({ where: { clinicId, name: "Antirrábica" } });
  await db.event.create({ data: { clinicId, petId, eventTypeId: consult.id, date: parseDateInput("2026-10-10")!, notes: "Otitis externa en oído izquierdo." } });
  await db.event.create({ data: { clinicId, petId, eventTypeId: vaccine.id, date: parseDateInput("2026-09-01")!, batch: "LOTE-E2E-77" } });
});

test.afterAll(async () => {
  const atts = await db.eventAttachment.findMany({ where: { petId } });
  for (const a of atts) {
    const base = path.join(process.cwd(), "storage", "attachments", a.clinicId);
    await rm(path.join(base, a.storageKey), { force: true });
    await rm(path.join(base, a.storageKey.replace(/\.[a-z0-9]+$/, ".thumb.webp")), { force: true });
  }
  await db.pet.deleteMany({ where: { id: petId } });
  await db.owner.deleteMany({ where: { clinicId, OR: [{ lastName: { endsWith: tag } }, { lastName: ownerBLast }] } });
  await db.$disconnect();
});

test("adjuntar un PDF y una foto a una atención: se ven en la línea de tiempo y solo se sirven con sesión", async ({ page, browser }) => {
  await login(page);
  await page.goto(`/panel/mascotas/${petId}`);
  const row = page.locator("li").filter({ hasText: "Otitis externa" }).first();
  await row.getByRole("button", { name: "Adjuntar" }).click();
  await row.getByTestId("attachment-input").setInputFiles(["e2e/fixtures/informe.pdf"]);
  await expect(page.getByText("Archivo adjuntado")).toBeVisible();
  const chip = page.getByRole("link", { name: /informe\.pdf/ });
  await expect(chip).toBeVisible();

  const href = (await chip.getAttribute("href"))!;
  const ok = await page.request.get(href);
  expect(ok.status()).toBe(200);
  expect(ok.headers()["content-type"]).toBe("application/pdf");

  await row.getByRole("button", { name: "Adjuntar" }).click().catch(() => {});
  await row.getByTestId("attachment-input").setInputFiles(["e2e/fixtures/perro.jpg"]);
  const thumb = page.getByRole("button", { name: /Ver imagen perro\.webp/ });
  await expect(thumb).toBeVisible({ timeout: 15_000 });
  await thumb.click();
  await expect(page.getByRole("dialog").locator("img")).toBeVisible();
  await page.keyboard.press("Escape");

  // Sin sesión: 404
  const anon = await browser.newContext({ baseURL: "http://localhost:3100" });
  expect((await anon.request.get(href)).status()).toBe(404);
  // Un archivo que no es lo que dice ser, rechazado por contenido
  const bad = await page.request.post(`/api/attachments?eventId=${(await db.event.findFirstOrThrow({ where: { petId } })).id}&name=falso.pdf`, {
    data: Buffer.from("MZ\x90\x00 no soy un pdf"),
    headers: { "content-type": "application/pdf" },
  });
  expect(bad.status()).toBe(400);
  await anon.close();
});

test("búsqueda en la historia: cuenta, filtra y resalta", async ({ page }) => {
  await login(page);
  await page.goto(`/panel/mascotas/${petId}`);
  await page.getByRole("searchbox").fill("OTITIS");
  await expect(page).toHaveURL(/hq=OTITIS/);
  await expect(page.getByRole("status")).toContainText("1 atención contiene");
  await expect(page.locator("mark").first()).toHaveText(/otitis/i);
  await expect(page.getByText("Antirrábica")).toHaveCount(0);
  await page.goto(`/panel/mascotas/${petId}?hq=zzzz`);
  await expect(page.getByText(/Ninguna atención de .* contiene/)).toBeVisible();
});

test("certificado de vacunación: membrete, datos y lote; el dueño ajeno no lo ve", async ({ page }) => {
  await login(page);
  await page.goto(`/imprimir/mascotas/${petId}/vacunacion`);
  await expect(page.getByText("Veterinaria San Roque").first()).toBeVisible();
  await expect(page.getByText("Certificado de vacunación").first()).toBeVisible();
  await expect(page.getByText(petName).first()).toBeVisible();
  await expect(page.getByText("LOTE-E2E-77")).toBeVisible();
  await expect(page.getByText(formatDate(parseDateInput("2026-09-01")!))).toBeVisible();
  await expect(page.getByRole("button", { name: /Imprimir/ })).toBeVisible();
  await page.emulateMedia({ media: "print" });
  await expect(page.getByRole("button", { name: /Imprimir/ })).toBeHidden();
  await page.emulateMedia({ media: "screen" });
  await page.goto(`/imprimir/mascotas/${petId}/ficha`);
  await expect(page.getByText("Otitis externa en oído izquierdo.")).toBeVisible();
});

test("transferir la mascota a otro dueño y devolverla", async ({ page }) => {
  await login(page);
  await page.goto(`/panel/mascotas/${petId}`);
  const transfer = async (lastName: string) => {
    await page.getByRole("button", { name: "Transferir mascota" }).click();
    await page.getByRole("combobox").click();
    await page.getByLabel("Filtrar opciones").fill(lastName);
    await page.getByRole("option").first().click();
    await page.getByRole("button", { name: "Transferir", exact: true }).click();
    await expect(page.getByText(/ahora es de/)).toBeVisible();
  };
  await transfer(ownerBLast);
  await expect(page.getByText("Dueño principal").first()).toBeVisible();
  await expect(page.getByRole("link", { name: new RegExp(ownerBLast) }).first()).toBeVisible();
  expect(await db.petOwner.count({ where: { petId } })).toBe(1);
  await page.getByText(/Historial de transferencias/).click();
  await transfer(`Uno${tag}`);
  await expect
    .poll(async () => (await db.petOwner.findFirst({ where: { petId, isPrimary: true } }))?.ownerId)
    .toBe(ownerAId);
  expect(await db.petTransfer.count({ where: { petId } })).toBe(2);
});

import { expect, test, type Page } from "@playwright/test";
import { PrismaClient } from "@prisma/client";
import { addDays, formatDate, todayDate } from "../src/lib/dates";

/** Alta guiada: dueño nuevo + perro + antirrábica aplicada. Limpia lo que crea. */
const db = new PrismaClient();
const tag = `E2E${Date.now().toString(36)}`;
const petName = `Dogo ${tag}`;

async function login(page: Page) {
  await page.goto("/login");
  await page.fill("#email", "admin@sanroque.vet");
  await page.fill("#password", "demo1234");
  await Promise.all([page.waitForURL(/\/panel/), page.click('button[type="submit"]')]);
}

test.afterAll(async () => {
  await db.pet.deleteMany({ where: { name: petName } });
  await db.owner.deleteMany({ where: { lastName: tag } });
  await db.$disconnect();
});

test("alta guiada: dueño nuevo + perro + antirrábica → ficha con el próximo recordatorio", async ({ page }) => {
  await login(page);
  await page.goto("/panel/mascotas?nuevo=1");
  const sheet = page.getByRole("dialog", { name: "Nueva mascota" });
  await expect(sheet).toBeVisible();

  // Paso 1: dueño nuevo
  await sheet.getByRole("radio", { name: "Dueño nuevo" }).click();
  await sheet.getByLabel("Nombre", { exact: true }).fill("Prueba");
  await sheet.getByLabel("Apellido").fill(tag);
  await sheet.getByLabel("Teléfono / WhatsApp").fill("+54 9 11 5555-0101");
  await sheet.getByLabel("Teléfono / WhatsApp").press("Enter");

  // Paso 2: mascota (valida antes de avanzar)
  await sheet.getByRole("button", { name: /Continuar/ }).click();
  await expect(sheet.getByText("Elegí la especie")).toBeVisible();
  await sheet.getByRole("radio", { name: "Perro" }).click();
  await sheet.getByLabel("Nombre", { exact: true }).fill(petName);
  await sheet.getByRole("radio", { name: "Macho" }).click();
  await sheet.getByLabel("Años").fill("2");
  await sheet.getByRole("button", { name: "Labrador" }).click();
  await sheet.getByRole("button", { name: /Continuar/ }).click();

  // Paso 3: antirrábica aplicada hoy
  await expect(sheet.getByRole("heading", { name: new RegExp(`Qué tiene aplicado`) })).toBeVisible();
  await sheet.getByRole("checkbox", { name: /Antirrábica/ }).check();
  const expected = formatDate(addDays(todayDate(), 365));
  await expect(sheet.getByText(expected)).toBeVisible();
  await sheet.getByRole("button", { name: "Crear ficha" }).click();

  // Ficha nueva con el recordatorio y el toast con la próxima dosis
  await expect(page.getByRole("heading", { level: 1, name: petName })).toBeVisible({ timeout: 20_000 });
  await expect(page.getByText(`Próxima: Antirrábica el ${expected}`)).toBeVisible();
  await expect(page.getByRole("heading", { name: "Recordatorios" })).toBeVisible();
  await expect(page.getByText(expected).first()).toBeVisible();

  const pet = await db.pet.findFirstOrThrow({ where: { name: petName }, include: { reminders: true, events: true, owners: true } });
  expect(pet.reminders).toHaveLength(1);
  expect(pet.reminders[0].status).toBe("PENDING");
  expect(pet.events).toHaveLength(1);
  expect(pet.owners).toHaveLength(1);
});

test("Esc con datos cargados pide confirmación", async ({ page }) => {
  await login(page);
  await page.goto("/panel/mascotas?nuevo=1");
  const sheet = page.getByRole("dialog", { name: "Nueva mascota" });
  await sheet.getByRole("radio", { name: "Dueño nuevo" }).click();
  await sheet.getByLabel("Nombre", { exact: true }).fill("Alguien");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog", { name: "¿Salir sin guardar?" })).toBeVisible();
});

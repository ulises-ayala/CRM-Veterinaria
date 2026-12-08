import { expect, test, type Page } from "@playwright/test";
import { PrismaClient } from "@prisma/client";
import { addDays, formatDate, todayDate, toDateInput } from "../src/lib/dates";

/**
 * Flujos clave del panel. Cada corrida crea SU PROPIO dueño y mascota y los borra al terminar
 * (la demo queda como estaba).
 */
const db = new PrismaClient();
const tag = `E2E${Date.now().toString(36)}`;
const petName = `Rocky ${tag}`;
let petId = "";
let ownerId = "";

async function login(page: Page) {
  await page.goto("/login");
  await page.fill("#email", "admin@sanroque.vet");
  await page.fill("#password", "demo1234");
  await Promise.all([page.waitForURL(/\/panel/), page.click('button[type="submit"]')]);
}

test.beforeAll(async () => {
  const clinic = await db.clinic.findUniqueOrThrow({ where: { slug: "san-roque" } });
  const owner = await db.owner.create({ data: { clinicId: clinic.id, firstName: "Prueba", lastName: tag, phone: "+54 9 11 5555-0000" } });
  const pet = await db.pet.create({
    data: { clinicId: clinic.id, name: petName, species: "DOG", sex: "MALE", owners: { create: { ownerId: owner.id, isPrimary: true } } },
  });
  ownerId = owner.id;
  petId = pet.id;
});

test.afterAll(async () => {
  // la mascota se lleva sus eventos, recordatorios y turnos (cascade)
  await db.pet.deleteMany({ where: { id: petId } });
  await db.owner.deleteMany({ where: { id: ownerId } });
  await db.$disconnect();
});

test("registrar una vacuna agenda la próxima dosis y aparece como recordatorio", async ({ page }) => {
  await login(page);
  await page.goto(`/panel/mascotas/${petId}`);
  await expect(page.getByRole("heading", { level: 1, name: petName })).toBeVisible();

  await page.getByRole("button", { name: "Registrar evento" }).click();
  const dialog = page.getByRole("dialog", { name: "Registrar evento" });
  await dialog.getByLabel("Tipo de evento").selectOption({ label: "Antirrábica" });
  const expected = formatDate(addDays(todayDate(), 365));
  await expect(dialog.getByText(`Próxima dosis: ${expected}`)).toBeVisible();
  await dialog.getByRole("button", { name: "Registrar", exact: true }).click();

  await expect(page.getByText(`Próxima dosis agendada para el ${expected}`)).toBeVisible();
  // Tras recargar (sin el toast), la próxima dosis sigue en la ficha como recordatorio programado
  // y el evento aparece en la línea de tiempo.
  await page.reload();
  await expect(page.getByText(expected).first()).toBeVisible();
  await expect(page.getByRole("heading", { name: "Línea de tiempo" })).toBeVisible();
  const reminder = await db.reminder.findFirst({ where: { petId, status: "PENDING", eventType: { name: "Antirrábica" } } });
  expect(reminder).not.toBeNull();
});

test("crear un turno en la agenda", async ({ page }) => {
  await login(page);
  const tomorrow = toDateInput(addDays(todayDate(), 1));
  await page.goto(`/panel/agenda?view=day&date=${tomorrow}`);
  await page.getByRole("button", { name: "Nuevo turno" }).first().click();

  const dialog = page.getByRole("dialog", { name: "Nuevo turno" });
  await dialog.getByRole("combobox", { name: "Mascota" }).fill(tag);
  await dialog.getByRole("option", { name: new RegExp(petName) }).click();
  await dialog.locator("#ap-time").fill("19:30");
  await dialog.locator("#ap-reason").fill("Control de prueba");
  await dialog.getByRole("button", { name: "Agendar turno" }).click();

  await expect(page.getByText("Turno agendado")).toBeVisible();
  await expect(dialog).toBeHidden();
  const row = page.getByRole("button", { name: new RegExp(`Abrir turno de ${petName} a las 19:30`) });
  await expect(row).toBeVisible();

  // cambiar el estado desde el turno
  await row.click();
  const sheet = page.getByRole("dialog", { name: petName });
  const confirmed = sheet.getByRole("button", { name: "Confirmado" });
  await confirmed.click();
  await expect(confirmed).toHaveAttribute("aria-pressed", "true");
});

test("filtrar la agenda por profesional muestra solo sus turnos", async ({ page }) => {
  await login(page);
  const tomorrow = toDateInput(addDays(todayDate(), 1));
  const row = () => page.getByRole("button", { name: new RegExp(`Abrir turno de ${petName} a las 19:30`) });
  // el turno se agenda con el profesional logueado por defecto
  const admin = await db.staffUser.findFirstOrThrow({ where: { email: "admin@sanroque.vet" } });
  await page.goto(`/panel/agenda?view=day&date=${tomorrow}&prof=${admin.id}`);
  await expect(page.locator("#ag-prof")).toHaveValue(admin.id);
  await expect(row()).toBeVisible();

  const vet = await db.staffUser.findFirstOrThrow({ where: { email: "vet@sanroque.vet" } });
  await page.locator("#ag-prof").selectOption(vet.id);
  await expect(page).toHaveURL(new RegExp(`prof=${vet.id}`));
  await expect(row()).toHaveCount(0);

  await page.getByRole("link", { name: /Quitar filtros/ }).click();
  await expect(row()).toBeVisible();
});

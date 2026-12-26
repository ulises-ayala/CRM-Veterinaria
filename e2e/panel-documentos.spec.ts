import { expect, test, type Page } from "@playwright/test";
import { PrismaClient } from "@prisma/client";

/** Recetas y consentimientos: emitir, imprimir y permisos. Crea su propia mascota y la limpia. */
const db = new PrismaClient();
const tag = `D${Date.now().toString(36)}`;
const petName = `Doc ${tag}`;
let clinicId = "";
let petId = "";
let ownerId = "";

async function login(page: Page, email: string) {
  await page.goto("/login");
  await page.fill("#email", email);
  await page.fill("#password", "demo1234");
  await Promise.all([page.waitForURL(/\/panel/), page.click('button[type="submit"]')]);
}

/** Con E2E_SHOTS=<carpeta> guarda capturas para la revisión visual. */
async function shot(page: Page, name: string) {
  if (!process.env.E2E_SHOTS) return;
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${process.env.E2E_SHOTS}/${name}.png` });
}

test.beforeAll(async () => {
  clinicId = (await db.clinic.findUniqueOrThrow({ where: { slug: "san-roque" } })).id;
  ownerId = (await db.owner.create({ data: { clinicId, firstName: "Julia", lastName: `Firma${tag}`, dni: "30111222" } })).id;
  petId = (
    await db.pet.create({
      data: { clinicId, name: petName, species: "DOG", sex: "MALE", owners: { create: { ownerId, isPrimary: true } }, weights: { create: { weightKg: 12.5, date: new Date("2026-01-10T00:00:00Z") } } },
    })
  ).id;
});

test.afterAll(async () => {
  await db.pet.deleteMany({ where: { id: petId } });
  await db.owner.deleteMany({ where: { id: ownerId } });
  await db.$disconnect();
});

test("emitir una receta con dos medicamentos: se imprime y queda en la ficha", async ({ page }) => {
  await login(page, "vet@sanroque.vet");
  await page.goto(`/panel/mascotas/${petId}`);
  await page.getByRole("button", { name: "Documentos" }).click();
  await page.getByRole("menuitem", { name: "Nueva receta" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Diagnóstico (opcional)").fill("Otitis externa");
  await dialog.getByLabel("Nombre y presentación").fill("Medicamento A");
  await dialog.getByLabel("Cantidad").fill("1 frasco");
  await dialog.getByLabel("Cómo se administra").fill("4 gotas cada 12 horas, 10 días");
  await dialog.getByRole("button", { name: "Agregar otro medicamento" }).click();
  await dialog.getByLabel("Nombre y presentación").nth(1).fill("Medicamento B");
  await dialog.getByLabel("Cómo se administra").nth(1).fill("Medio comprimido por día");
  await shot(page, "receta-form");
  await page.setViewportSize({ width: 375, height: 812 });
  await shot(page, "receta-form-mobile");
  await page.setViewportSize({ width: 1280, height: 900 });
  await dialog.getByRole("button", { name: "Guardar e imprimir" }).click();

  await page.waitForURL(/\/imprimir\/documentos\//);
  const sheet = page.locator(".print-sheet");
  for (const t of [petName, "12,5 kg", "Otitis externa", "Medicamento A", "Cantidad: 1 frasco", "Medicamento B"]) await expect(sheet).toContainText(t);
  await shot(page, "receta-print");

  await page.goto(`/panel/mascotas/${petId}`);
  await expect(page.getByRole("link", { name: /Medicamento A, Medicamento B/ })).toBeVisible();
  await shot(page, "ficha");
});

test("recepción prepara un consentimiento pero no puede recetar", async ({ page }) => {
  await login(page, "recepcion@sanroque.vet");
  await page.goto(`/panel/mascotas/${petId}`);
  await page.getByRole("button", { name: "Documentos" }).click();
  await expect(page.getByRole("menuitem", { name: "Nueva receta" })).toHaveCount(0);
  await page.getByRole("menuitem", { name: "Nuevo consentimiento" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Modelo").selectOption("hospitalization");
  await expect(dialog.getByLabel("Procedimiento")).toHaveValue("Internación");
  await shot(page, "consentimiento-form");
  await dialog.getByRole("button", { name: "Guardar e imprimir" }).click();
  await page.waitForURL(/\/imprimir\/documentos\//);
  const sheet = page.locator(".print-sheet");
  for (const t of ["Consentimiento informado", "Internación", `Julia Firma${tag}`, "DNI 30111222"]) await expect(sheet).toContainText(t);
  await shot(page, "consentimiento-print");
  await page.setViewportSize({ width: 375, height: 812 });
  await shot(page, "consentimiento-print-mobile");
});

test("administración carga la matrícula de un veterinario", async ({ page }) => {
  const vet = await db.staffUser.findFirstOrThrow({ where: { clinicId, email: "vet@sanroque.vet" } });
  try {
    await login(page, "admin@sanroque.vet");
    await page.goto("/panel/configuracion?tab=equipo");
    if (!(await page.getByRole("button", { name: `Acciones para ${vet.name}` }).isVisible())) await page.getByRole("tab", { name: "Equipo" }).click();
    await page.getByRole("button", { name: `Acciones para ${vet.name}` }).click();
    await page.getByRole("menuitem", { name: /matrícula/ }).click();
    await page.getByRole("textbox", { name: "Matrícula" }).fill("MP 7777");
    await page.getByRole("button", { name: "Guardar matrícula" }).click();
    await expect(page.getByText("vet@sanroque.vet · MP 7777")).toBeVisible();
    await shot(page, "matricula");
  } finally {
    await db.staffUser.update({ where: { id: vet.id }, data: { license: vet.license } });
  }
});

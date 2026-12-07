import { expect, test, type Page } from "@playwright/test";
import { PrismaClient } from "@prisma/client";

/** Registrar un cobro por el diálogo, verlo en Movimientos y ver el KPI en Análisis. Limpia lo que crea. */
const db = new PrismaClient();
const tag = `E2E${Date.now().toString(36)}`;
// Monto único y improbable en la seed (múltiplos de 500): se busca por descripción igual.
const AMOUNT_INPUT = "123.457";
const AMOUNT_LABEL = "$ 123.457";

async function login(page: Page, email = "admin@sanroque.vet") {
  await page.goto("/login");
  await page.fill("#email", email);
  await page.fill("#password", "demo1234");
  await Promise.all([page.waitForURL(/\/panel/), page.click('button[type="submit"]')]);
}

test.afterAll(async () => {
  await db.payment.deleteMany({ where: { description: { contains: tag } } });
  await db.$disconnect();
});

test("registrar un cobro lo muestra en Movimientos y suma en Análisis", async ({ page }) => {
  await login(page);
  await page.goto("/panel/cobros");
  await expect(page.getByRole("heading", { level: 1, name: "Cobros" })).toBeVisible();

  // Ingresos antes de registrar
  // En producción, las navegaciones que solo cambian ?params a veces no se confirman (problema conocido, en investigación): se reintenta.
  await expect(async () => {
    await page.getByRole("link", { name: "Análisis" }).click();
    await expect(page).toHaveURL(/vista=analisis/, { timeout: 3_000 });
  }).toPass({ timeout: 30_000 });
  const kpi = page.getByText("Ingresos del período").locator("xpath=following-sibling::p[1]");
  await expect(kpi).toBeVisible();
  const toCents = (t: string) => Number(t.replace(/[^\d,]/g, "").replace(",", ".")) * 100;
  const before = toCents((await kpi.textContent()) ?? "0");

  await page.getByRole("link", { name: "Movimientos" }).click();
  await page.getByRole("button", { name: "Registrar cobro" }).first().click();
  const dialog = page.getByRole("dialog", { name: "Registrar cobro" });
  await expect(dialog.getByLabel("Monto")).toBeFocused();
  await dialog.getByLabel("Monto").fill(AMOUNT_INPUT);
  await dialog.getByRole("radio", { name: "Petshop" }).click();
  await dialog.getByRole("radio", { name: "Transferencia" }).click();
  await dialog.getByLabel("Descripción").fill(`Alimento ${tag}`);
  await dialog.getByLabel("Descripción").press("Enter"); // Enter envía

  await expect(page.getByText(`Cobro registrado · ${AMOUNT_LABEL}`)).toBeVisible();
  await expect(dialog).toBeHidden();

  // En Movimientos, con el monto y la descripción correctos
  await page.goto(`/panel/cobros?q=${tag}`);
  const row = page.getByRole("button", { name: /Editar cobro de \$ 123\.457/ });
  await expect(row).toBeVisible();
  await expect(row).toContainText(`Alimento ${tag}`);
  await expect(row).toContainText("Transferencia");

  // En Análisis, el KPI sumó el cobro
  await page.goto("/panel/cobros?vista=analisis");
  await expect(kpi).toBeVisible();
  const after = toCents((await kpi.textContent()) ?? "0");
  expect(after - before).toBe(123_457 * 100);

  // Editar y eliminar desde la lista
  await page.goto(`/panel/cobros?q=${tag}`);
  await row.click();
  const edit = page.getByRole("dialog", { name: "Editar cobro" });
  await edit.getByLabel("Monto").fill("5000");
  await edit.getByRole("button", { name: "Guardar cambios" }).click();
  await expect(page.getByText("Cobro actualizado · $ 5.000")).toBeVisible();
  await page.getByRole("button", { name: /Editar cobro de \$ 5\.000/ }).click();
  await page.getByRole("dialog", { name: "Editar cobro" }).getByRole("button", { name: "Eliminar" }).click();
  await page.getByRole("button", { name: "Sí, eliminar" }).click();
  await expect(page.getByText("Cobro eliminado")).toBeVisible();
  expect(await db.payment.count({ where: { description: { contains: tag } } })).toBe(0);
});

test("recepción no ve el Análisis", async ({ page }) => {
  await login(page, "recepcion@sanroque.vet");
  await page.goto("/panel/cobros");
  await expect(page.getByRole("link", { name: "Análisis" })).toHaveCount(0);
  await page.goto("/panel/cobros?vista=analisis");
  await expect(page.getByText("Ingresos del período")).toHaveCount(0);
  await expect(page.getByRole("heading", { level: 1, name: "Cobros" })).toBeVisible();
});

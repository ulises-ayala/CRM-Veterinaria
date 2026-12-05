import { expect, test, type Page } from "@playwright/test";
import { PrismaClient } from "@prisma/client";

/** Caja (Fase 12): egreso, pago a cuenta FIFO de un cliente, pago a proveedor y cierre de caja con diferencia. Crea datos con etiqueta y los limpia. */
const db = new PrismaClient();
const tag = `E2E${Date.now().toString(36)}`;
const day = 86_400_000;

async function login(page: Page, email = "admin@sanroque.vet") {
  await page.goto("/login");
  await page.fill("#email", email);
  await page.fill("#password", "demo1234");
  await Promise.all([page.waitForURL(/\/panel/), page.click('button[type="submit"]')]);
}

test.afterAll(async () => {
  const owners = await db.owner.findMany({ where: { lastName: { contains: tag } }, select: { id: true } });
  const ownerIds = owners.map((o) => o.id);
  await db.payment.deleteMany({ where: { ownerId: { in: ownerIds } } });
  await db.sale.deleteMany({ where: { ownerId: { in: ownerIds } } });
  await db.owner.deleteMany({ where: { id: { in: ownerIds } } });
  await db.expense.deleteMany({ where: { OR: [{ description: { contains: tag } }, { supplier: { name: { contains: tag } } }] } });
  await db.purchase.deleteMany({ where: { supplier: { name: { contains: tag } } } });
  await db.supplier.deleteMany({ where: { name: { contains: tag } } });
  await db.cashClosure.deleteMany({ where: { note: { contains: tag } } });
  await db.$disconnect();
});

test("registrar un egreso lo muestra en Egresos con su subtotal", async ({ page }) => {
  await login(page);
  await page.goto("/panel/caja/egresos");
  await expect(page.getByRole("heading", { level: 1, name: "Egresos" })).toBeVisible();
  await page.getByRole("button", { name: "Registrar egreso" }).first().click();
  const dialog = page.getByRole("dialog", { name: "Registrar egreso" });
  await expect(dialog.getByLabel("Monto")).toBeFocused();
  await dialog.getByLabel("Monto").fill("87.654");
  await dialog.getByRole("radio", { name: "Insumos" }).click();
  await dialog.getByRole("radio", { name: "Transferencia" }).click();
  await dialog.getByLabel("Descripción").fill(`Gasas ${tag}`);
  await dialog.getByLabel("Descripción").press("Enter");
  await expect(page.getByText("Egreso registrado · $ 87.654")).toBeVisible();
  await page.goto(`/panel/caja/egresos?q=${tag}`);
  const row = page.getByRole("button", { name: /Editar egreso de \$ 87\.654/ });
  await expect(row).toContainText(`Gasas ${tag}`);
  await expect(row).toContainText("Transferencia");
  expect(await db.expense.count({ where: { description: { contains: tag }, category: "SUPPLIES", amountCents: 87_654_00 } })).toBe(1);
  // Resumen: la administración lo ve en la caja
  await page.goto("/panel/caja");
  await expect(page.getByText("Posición económica")).toBeVisible();
});

test("pagar la deuda de un cliente a cuenta se reparte FIFO entre sus ventas y aparece en Cobros", async ({ page }) => {
  const clinic = await db.clinic.findFirstOrThrow({ where: { slug: "san-roque" } });
  const owner = await db.owner.create({ data: { clinicId: clinic.id, firstName: "Deudora", lastName: `Prueba ${tag}`, phone: "11 5000-1234" } });
  const base = 900_000 + Math.floor(Math.random() * 90_000);
  const mk = (n: number, total: number, ago: number) =>
    db.sale.create({
      data: {
        clinicId: clinic.id, number: base + n, status: "COMPLETED", ownerId: owner.id, totalCents: total, balanceCents: total, paidCents: 0,
        completedAt: new Date(Date.now() - ago * day), createdAt: new Date(Date.now() - ago * day),
        items: { create: [{ description: "Consulta", qtyMilli: 1000, listPriceCents: total, unitPriceCents: total, lineTotalCents: total, paymentCategory: "CONSULTATION" }] },
      },
    });
  const older = await mk(1, 100_000_00, 40);
  const newer = await mk(2, 80_000_00, 5);

  await login(page);
  // Ranking: aparece con su deuda y un link de WhatsApp con el monto
  await page.goto("/panel/caja/cuentas");
  const rowItem = page.getByRole("listitem").filter({ hasText: `Deudora Prueba ${tag}` });
  await expect(rowItem).toContainText("$ 180.000");
  await expect(rowItem.getByRole("link", { name: "Avisar" })).toHaveAttribute("href", /wa\.me\/.*180\.000/);

  await page.goto(`/panel/caja/cuentas/clientes/${owner.id}`);
  await expect(page.getByRole("heading", { level: 1, name: `Deudora Prueba ${tag}` })).toBeVisible();
  await page.getByRole("button", { name: "Registrar pago" }).first().click();
  const dialog = page.getByRole("dialog", { name: "Registrar pago a cuenta" });
  await dialog.getByLabel("Monto").fill("130.000");
  await dialog.getByRole("radio", { name: "Transferencia" }).click();
  await dialog.getByRole("button", { name: "Registrar pago" }).click();
  await expect(page.getByText("Pago registrado · $ 130.000")).toBeVisible();
  await expect(dialog).toBeHidden();

  const a = await db.sale.findUniqueOrThrow({ where: { id: older.id } });
  const b = await db.sale.findUniqueOrThrow({ where: { id: newer.id } });
  expect([a.balanceCents, b.balanceCents]).toEqual([0, 50_000_00]);
  const pays = await db.payment.findMany({ where: { ownerId: owner.id } });
  expect(pays.reduce((n, p) => n + p.amountCents, 0)).toBe(130_000_00);
  expect(pays.every((p) => p.method === "TRANSFER")).toBe(true);

  // El saldo en la cuenta y en la ficha del dueño
  await expect(page.getByText("Debe $ 50.000")).toBeVisible();
  await page.goto(`/panel/duenos/${owner.id}`);
  await expect(page.getByText("Es lo que Deudora debe de ventas a cuenta.")).toBeVisible();

  // Cobros: los cobros nuevos están a nombre del dueño
  await page.goto(`/panel/cobros?periodo=today&q=${encodeURIComponent(tag)}`);
  await expect(page.getByRole("button", { name: /Editar cobro de \$ 100\.000/ })).toBeVisible();
  await expect(page.getByRole("button", { name: /Editar cobro de \$ 30\.000/ })).toBeVisible();

  // Resumen de cuenta imprimible
  await page.goto(`/imprimir/cuentas/${owner.id}`);
  await expect(page.getByText("Resumen de cuenta").first()).toBeVisible();
});

test("pagar a un proveedor baja su deuda y deja un egreso atado a la compra", async ({ page }) => {
  const clinic = await db.clinic.findFirstOrThrow({ where: { slug: "san-roque" } });
  const supplier = await db.supplier.create({ data: { clinicId: clinic.id, name: `Proveedor ${tag}` } });
  const last = await db.purchase.findFirst({ where: { clinicId: clinic.id }, orderBy: { number: "desc" }, select: { number: true } });
  const purchase = await db.purchase.create({
    data: { clinicId: clinic.id, number: (last?.number ?? 0) + 1000, supplierId: supplier.id, invoiceDate: new Date(Date.now() - 20 * day), itemsTotalCents: 200_000_00, totalCents: 200_000_00, balanceCents: 200_000_00 },
  });

  await login(page);
  await page.goto(`/panel/caja/cuentas/proveedores/${supplier.id}`);
  await expect(page.getByRole("heading", { level: 1, name: `Proveedor ${tag}` })).toBeVisible();
  await page.getByRole("button", { name: "Pagar", exact: true }).first().click();
  const dialog = page.getByRole("dialog", { name: "Pagar a proveedor" });
  await dialog.getByLabel("Monto").fill("120.000");
  await dialog.getByRole("button", { name: "Registrar pago" }).click();
  await expect(page.getByText("Pago a proveedor registrado · $ 120.000")).toBeVisible();
  await expect(dialog).toBeHidden();

  const p = await db.purchase.findUniqueOrThrow({ where: { id: purchase.id } });
  expect([p.paidCents, p.balanceCents]).toEqual([120_000_00, 80_000_00]);
  const ex = await db.expense.findMany({ where: { supplierId: supplier.id } });
  expect(ex).toHaveLength(1);
  expect(ex[0]).toMatchObject({ amountCents: 120_000_00, category: "SUPPLIER", purchaseId: purchase.id, method: "CASH" });
  await expect(page.getByText("Le debés $ 80.000")).toBeVisible();

  // Recepción no ve las cuentas de proveedores
  await page.context().clearCookies();
  await login(page, "recepcion@sanroque.vet");
  await page.goto(`/panel/caja/cuentas/proveedores/${supplier.id}`);
  await expect(page.getByRole("heading", { level: 1, name: `Proveedor ${tag}` })).toHaveCount(0);
  await expect(page.getByText("Estás al día con este proveedor").or(page.getByText(`Proveedor ${tag}`))).toHaveCount(0);
});

test("cierre de caja con diferencia exige nota y queda en el historial", async ({ page }) => {
  await login(page);
  await page.goto("/panel/caja/diaria");
  await expect(page.getByRole("heading", { level: 1, name: "Caja diaria" })).toBeVisible();
  await page.getByLabel("Efectivo contado en el cajón").fill("1");
  await expect(page.getByText(/Faltan|Sobran/).first()).toBeVisible();
  // Sin nota: se frena
  await page.getByRole("button", { name: "Cerrar caja" }).click();
  await expect(page.getByText("Hay diferencia: contanos qué pasó.")).toBeVisible();
  await page.getByLabel(/Nota/).fill(`Conteo de prueba ${tag}`);
  await page.getByRole("button", { name: "Cerrar caja" }).click();
  await page.getByRole("button", { name: "Sí, cerrar caja" }).click();
  await expect(page.getByText("Caja cerrada")).toBeVisible();
  const c = await db.cashClosure.findFirstOrThrow({ where: { note: { contains: tag } } });
  expect(c.countedCents).toBe(100);
  expect(c.differenceCents).toBe(100 - c.expectedCents);
  expect(c.differenceCents).not.toBe(0);
  await expect(page.getByText(`Conteo de prueba ${tag}`).last()).toBeVisible();
});

test("recepción: caja diaria sí, resumen no, y solo carga gastos chicos", async ({ page }) => {
  await login(page, "recepcion@sanroque.vet");
  await page.goto("/panel/caja");
  await expect(page).toHaveURL(/\/panel\/caja\/diaria/);
  await expect(page.getByRole("link", { name: "Resumen" })).toHaveCount(0);
  await page.goto("/panel/caja/egresos");
  await page.getByRole("button", { name: "Registrar egreso" }).first().click();
  const dialog = page.getByRole("dialog", { name: "Registrar egreso" });
  await expect(dialog.getByRole("radio", { name: "Insumos" })).toBeVisible();
  await expect(dialog.getByRole("radio", { name: "Sueldos y cargas" })).toHaveCount(0);
});

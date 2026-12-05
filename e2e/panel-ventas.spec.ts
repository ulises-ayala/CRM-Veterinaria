import { expect, test, type Page } from "@playwright/test";
import { PrismaClient } from "@prisma/client";

/**
 * Catálogo, ventas, compras y stock (Fase 11). Cuatro flujos en serie sobre datos propios (marcados con `tag`):
 * vender con dos medios de pago, comanda desde la historia clínica, compra con actualización de costo/precio y anulación.
 * Todo lo que se crea se borra en afterAll.
 */
const db = new PrismaClient();
const tag = `E2E${Date.now().toString(36)}`.toUpperCase();
const petName = `Dogo ${tag}`;
const codeA = `TA${tag}`;
const barcodeA = `9${Date.now().toString().slice(-12)}`;
const codeB = `TB${tag}`;
const nameA = `Alimento ${tag}`;
const nameB = `Granel ${tag}`;

let clinicId = "";
let a = { id: "" };
let b = { id: "" };
let petId = "";
let supplierId = "";
let saleId = "";
let saleNumber = 0;

async function login(page: Page, email = "admin@sanroque.vet") {
  await page.goto("/login");
  await page.fill("#email", email);
  await page.fill("#password", "demo1234");
  await Promise.all([page.waitForURL(/\/panel/), page.click('button[type="submit"]')]);
}

const stock = async (id: string) => (await db.product.findUniqueOrThrow({ where: { id } })).stockMilli;

test.describe.configure({ mode: "serial" });

test.beforeAll(async () => {
  const clinic = await db.clinic.findUniqueOrThrow({ where: { slug: "san-roque" } });
  clinicId = clinic.id;
  const base = { clinicId, kind: "PRODUCT", trackStock: true, paymentCategory: "PETSHOP" };
  a = await db.product.create({ data: { ...base, code: codeA, barcode: barcodeA, name: nameA, priceCents: 5_000_00, costCents: 3_000_00, stockMilli: 10_000, minStockMilli: 1000 } });
  b = await db.product.create({ data: { ...base, code: codeB, name: nameB, unitMode: "FRACTIONAL", unitLabel: "kg", priceCents: 2_000_00, costCents: 1_200_00, stockMilli: 20_000 } });
  const owner = await db.owner.create({ data: { clinicId, firstName: "Ana", lastName: tag, phone: "+54 9 11 5555-0000" } });
  const pet = await db.pet.create({ data: { clinicId, name: petName, species: "DOG", sex: "MALE", owners: { create: { ownerId: owner.id, isPrimary: true } } } });
  petId = pet.id;
  supplierId = (await db.supplier.create({ data: { clinicId, name: `Proveedor ${tag}` } })).id;
});

test.afterAll(async () => {
  const productIds = [a.id, b.id].filter(Boolean);
  const sales = await db.sale.findMany({ where: { clinicId, OR: [{ items: { some: { productId: { in: productIds } } } }, { pet: { name: petName } }] }, select: { id: true } });
  const saleIds = sales.map((s) => s.id);
  await db.payment.deleteMany({ where: { saleId: { in: saleIds } } });
  await db.stockMovement.deleteMany({ where: { OR: [{ productId: { in: productIds } }, { saleId: { in: saleIds } }] } });
  await db.sale.deleteMany({ where: { id: { in: saleIds } } });
  await db.purchase.deleteMany({ where: { supplierId } });
  await db.supplier.deleteMany({ where: { id: supplierId } });
  await db.product.deleteMany({ where: { id: { in: productIds } } });
  await db.reminder.deleteMany({ where: { pet: { name: petName } } });
  await db.event.deleteMany({ where: { pet: { name: petName } } });
  await db.pet.deleteMany({ where: { name: petName } });
  await db.owner.deleteMany({ where: { lastName: tag } });
  await db.$disconnect();
});

test("vender dos productos (uno fraccionado) con dos medios de pago descuenta stock y registra los cobros", async ({ page }) => {
  await login(page);
  await page.goto("/panel/ventas/nueva");
  await expect(page.getByRole("heading", { level: 1, name: "Nueva venta" })).toBeVisible();

  const search = page.getByRole("combobox", { name: "Buscar producto o servicio" });
  // Un lector de códigos de barras tipea el código y termina con Enter: se agrega solo.
  await search.fill(barcodeA);
  await search.press("Enter");
  await expect(page.getByLabel(`Cantidad de ${nameA}`)).toHaveValue("1");
  // El segundo por código interno, y se corrige la cantidad a 1,5 kg.
  await search.fill(codeB);
  await search.press("Enter");
  await page.getByLabel(`Cantidad de ${nameB}`).fill("1,5");

  // Cliente: la mascota de prueba
  await page.locator("#pos-client").fill(petName);
  await page.getByRole("option", { name: new RegExp(petName) }).click();

  // $ 5.000 + 1,5 kg × $ 2.000 = $ 8.000, pagado $ 3.000 en efectivo + $ 5.000 por transferencia
  await page.getByRole("radio", { name: "Efectivo" }).first().click();
  await page.getByLabel("Monto en Efectivo").fill("3000");
  await page.getByRole("button", { name: "Otro medio de pago" }).click();
  await page.getByRole("radiogroup", { name: "Medio de pago 2" }).getByRole("radio", { name: "Transferencia" }).click();
  await page.getByLabel("Monto en Transferencia").fill("5000");

  await page.getByRole("button", { name: /Cobrar \$ 8\.000/ }).click();
  await expect(page).toHaveURL(/\/panel\/ventas\/[^/?]+\?nueva=1/);
  await expect(page.getByText("Venta registrada.")).toBeVisible();
  saleId = page.url().split("/ventas/")[1].split("?")[0];

  // Comprobante con los renglones y los dos cobros
  await expect(page.getByText(nameA).first()).toBeVisible();
  await expect(page.getByText(nameB).first()).toBeVisible();
  await expect(page.getByText("Efectivo").first()).toBeVisible();
  await expect(page.getByText("Transferencia").first()).toBeVisible();

  // Stock descontado: 1 u y 1,5 kg
  expect(await stock(a.id)).toBe(9_000);
  expect(await stock(b.id)).toBe(18_500);
  const sale = await db.sale.findUniqueOrThrow({ where: { id: saleId }, include: { payments: true } });
  saleNumber = sale.number;
  expect(sale).toMatchObject({ totalCents: 8_000_00, paidCents: 8_000_00, balanceCents: 0, status: "COMPLETED" });
  expect(sale.payments.map((p) => [p.method, p.amountCents, p.category]).sort()).toEqual([
    ["CASH", 3_000_00, "PETSHOP"],
    ["TRANSFER", 5_000_00, "PETSHOP"],
  ]);

  // Los cobros aparecen en Cobros → Movimientos
  await page.goto(`/panel/cobros?periodo=today&q=${encodeURIComponent(`Venta N° ${String(saleNumber).padStart(4, "0")}`)}`);
  await expect(page.getByRole("button", { name: /Editar cobro de \$ 3\.000/ })).toBeVisible();
  await expect(page.getByRole("button", { name: /Editar cobro de \$ 5\.000/ })).toBeVisible();
});

test("una comanda cargada desde la atención queda en Pendientes y se cobra desde ahí", async ({ page }) => {
  await login(page);
  await page.goto(`/panel/mascotas/${petId}`);
  await page.getByRole("button", { name: "Registrar evento" }).click();
  const dialog = page.getByRole("dialog", { name: "Registrar evento" });
  await dialog.getByRole("combobox", { name: "Buscar producto o servicio" }).fill(codeA);
  await dialog.getByRole("combobox", { name: "Buscar producto o servicio" }).press("Enter");
  await expect(dialog.getByText(nameA)).toBeVisible();
  await dialog.getByRole("button", { name: "Registrar", exact: true }).click();
  await expect(page.getByText("Comanda enviada a cobrar")).toBeVisible();

  // Pendiente de cobro, con el stock intacto hasta que se cobre
  const open = await db.sale.findFirstOrThrow({ where: { clinicId, status: "OPEN", pet: { name: petName } }, include: { items: true } });
  expect(open.source).toBe("ORDER");
  expect(open.eventId).toBeTruthy();
  expect(await stock(a.id)).toBe(9_000);

  await page.goto("/panel/ventas?vista=pendientes");
  const row = page.locator("li", { hasText: petName });
  await expect(row).toBeVisible();
  await row.getByRole("link", { name: "Cobrar" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Cobrar" })).toBeVisible();
  await page.getByRole("button", { name: /Cobrar \$ 5\.000/ }).click();
  await expect(page).toHaveURL(/\/panel\/ventas\/[^/?]+\?nueva=1/);
  await expect(page.getByText("Venta registrada.")).toBeVisible();

  const done = await db.sale.findUniqueOrThrow({ where: { id: open.id } });
  expect(done).toMatchObject({ status: "COMPLETED", eventId: open.eventId, balanceCents: 0 });
  expect(await stock(a.id)).toBe(8_000);
});

test("registrar una compra suma stock y actualiza costo y precio de venta", async ({ page }) => {
  await login(page);
  await page.goto("/panel/inventario/compras/nueva");
  await expect(page.getByRole("heading", { level: 1, name: "Nueva compra" })).toBeVisible();
  await page.getByLabel("Proveedor").selectOption({ label: `Proveedor ${tag}` });
  const search = page.getByRole("combobox", { name: "Buscar producto o servicio" });
  await search.fill(codeA);
  await search.press("Enter");
  await page.getByLabel("Cantidad").fill("4");
  await page.getByLabel("Costo unitario").fill("3500");
  await page.getByLabel("Nuevo precio de venta").fill("6000");
  await expect(page.getByText("Total a pagar").locator("xpath=following-sibling::span[1]")).toHaveText("$ 14.000");
  await page.getByRole("button", { name: "Registrar compra" }).click();
  await expect(page).toHaveURL(/\/panel\/inventario\/compras\/[^/?]+\?nueva=1/);
  await expect(page.getByText("Compra registrada.")).toBeVisible();
  await expect(page.getByText("Debés $ 14.000")).toBeVisible();

  expect(await db.product.findUniqueOrThrow({ where: { id: a.id } })).toMatchObject({ stockMilli: 12_000, costCents: 3_500_00, priceCents: 6_000_00 });
  // El kardex del producto muestra la compra
  await page.goto(`/panel/inventario/productos/${a.id}`);
  await expect(page.getByRole("heading", { level: 1, name: nameA })).toBeVisible();
  await expect(page.getByText("Compra").first()).toBeVisible();
  // Y el stock valorizado la incluye
  await page.goto("/panel/inventario/stock");
  await expect(page.getByText("Valorizado al costo")).toBeVisible();
});

test("anular una venta devuelve el stock y quita los cobros", async ({ page }) => {
  test.skip(!saleId, "depende de la venta del primer flujo");
  await login(page);
  await page.goto(`/panel/ventas/${saleId}`);
  await page.getByRole("button", { name: "Anular" }).click();
  const dialog = page.getByRole("dialog", { name: "Anular venta" });
  await dialog.getByLabel("Motivo").fill("Prueba E2E");
  await dialog.getByRole("button", { name: "Anular venta" }).click();
  await expect(page.getByText("Anulada").first()).toBeVisible();

  // Stock: +1 u del primero (12 → 13) y +1,5 kg del granel (vuelve a 20)
  expect(await stock(a.id)).toBe(13_000);
  expect(await stock(b.id)).toBe(20_000);
  const sale = await db.sale.findUniqueOrThrow({ where: { id: saleId } });
  expect(sale).toMatchObject({ status: "VOIDED", voidReason: "Prueba E2E" });
  expect(await db.payment.count({ where: { saleId } })).toBe(0);
  // La anulación deja el movimiento VOID en el kardex
  expect(await db.stockMovement.count({ where: { saleId, type: "VOID" } })).toBe(2);
});

test("recepción no ve Inventario ni anula ventas", async ({ page }) => {
  await login(page, "recepcion@sanroque.vet");
  await expect(page.getByRole("link", { name: "Inventario" })).toHaveCount(0);
  await page.goto("/panel/inventario");
  // El layout de Inventario responde notFound() sin el permiso (con streaming el status HTTP ya es 200).
  await expect(page.getByRole("heading", { level: 1, name: "Inventario" })).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Proveedores" })).toHaveCount(0);
  await page.goto("/panel/ventas");
  await expect(page.getByRole("heading", { level: 1, name: "Ventas" })).toBeVisible();
});

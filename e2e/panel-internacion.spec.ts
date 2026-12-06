import { expect, test, type Page } from "@playwright/test";
import { PrismaClient } from "@prisma/client";

/**
 * Internación y guardería (Fase 14): internar desde la ficha, evolución con signos vitales, dar una dosis, cargar un producto
 * y dar el alta dejando saldo en cuenta; el informe imprimible muestra los datos. Recepción hace guardería pero no internación.
 * Crea sus propios datos con etiqueta y los limpia.
 */
const db = new PrismaClient();
const tag = `E2E${Date.now().toString(36)}`;
const petName = `Intern ${tag}`;
const boardPet = `Guard ${tag}`;
const drug = `Fármaco${tag}`;
const prodName = `Insumo ${tag}`;
const rateName = `Tarifa ${tag}`;
const prodCode = `IN${tag}`.slice(0, 14);
let clinicId = "";
let petId = "";
let stayId = "";

async function login(page: Page, email = "admin@sanroque.vet") {
  await page.goto("/login");
  await page.fill("#email", email);
  await page.fill("#password", "demo1234");
  await Promise.all([page.waitForURL(/\/panel/), page.click('button[type="submit"]')]);
}

test.describe.configure({ mode: "serial" });

test.beforeAll(async () => {
  const clinic = await db.clinic.findUniqueOrThrow({ where: { slug: "san-roque" } });
  clinicId = clinic.id;
  await db.product.create({ data: { clinicId, kind: "PRODUCT", trackStock: true, paymentCategory: "MEDICATION", code: prodCode, name: prodName, priceCents: 5_000_00, costCents: 2_000_00, stockMilli: 10_000 } });
  await db.product.create({ data: { clinicId, kind: "SERVICE", trackStock: false, paymentCategory: "CONSULTATION", code: `TR${tag}`.slice(0, 14), name: rateName, priceCents: 20_000_00 } });
  const owner = await db.owner.create({ data: { clinicId, firstName: "Laura", lastName: tag, phone: "+54 9 11 5555-0014", email: `laura.${tag.toLowerCase()}@example.com` } });
  const pet = await db.pet.create({ data: { clinicId, name: petName, species: "DOG", sex: "FEMALE", owners: { create: { ownerId: owner.id, isPrimary: true } } } });
  petId = pet.id;
  await db.pet.create({ data: { clinicId, name: boardPet, species: "CAT", sex: "MALE", owners: { create: { ownerId: owner.id, isPrimary: true } } } });
});

test.afterAll(async () => {
  const pets = await db.pet.findMany({ where: { name: { contains: tag } }, select: { id: true } });
  const petIds = pets.map((p) => p.id);
  const products = await db.product.findMany({ where: { name: { contains: tag } }, select: { id: true } });
  const productIds = products.map((p) => p.id);
  const stays = await db.stay.findMany({ where: { petId: { in: petIds } }, select: { id: true, saleId: true } });
  const saleIds = stays.map((s) => s.saleId).filter((x): x is string => !!x);
  await db.notification.deleteMany({ where: { stayId: { in: stays.map((s) => s.id) } } });
  await db.stay.deleteMany({ where: { petId: { in: petIds } } });
  await db.payment.deleteMany({ where: { saleId: { in: saleIds } } });
  await db.stockMovement.deleteMany({ where: { OR: [{ productId: { in: productIds } }, { saleId: { in: saleIds } }] } });
  await db.sale.deleteMany({ where: { id: { in: saleIds } } });
  await db.reminder.deleteMany({ where: { petId: { in: petIds } } });
  await db.event.deleteMany({ where: { petId: { in: petIds } } });
  await db.weightRecord.deleteMany({ where: { petId: { in: petIds } } });
  await db.pet.deleteMany({ where: { id: { in: petIds } } });
  await db.owner.deleteMany({ where: { lastName: tag } });
  await db.product.deleteMany({ where: { id: { in: productIds } } });
  await db.$disconnect();
});

test("internar desde la ficha, evolucionar, dar una dosis, cargar un producto y dar el alta con saldo en cuenta", async ({ page }) => {
  await login(page);
  await page.goto(`/panel/mascotas/${petId}`);
  await page.getByRole("button", { name: "Internar", exact: true }).click();
  const admit = page.getByRole("dialog", { name: "Internar paciente" });
  await admit.getByLabel("Motivo de la internación").fill(`Gastroenteritis ${tag}`);
  await admit.getByLabel("Tarifa diaria").selectOption({ label: `${rateName} · $ 20.000` });
  await admit.getByRole("button", { name: "Internar", exact: true }).click();
  await page.waitForURL((u) => u.pathname.startsWith("/panel/internacion/") && u.pathname.length > 20);
  await expect(page.getByRole("heading", { level: 1, name: petName })).toBeVisible();
  stayId = page.url().split("/").pop()!;
  expect((await db.stay.findUniqueOrThrow({ where: { id: stayId } })).status).toBe("ACTIVE");

  // Evolución con signos vitales (fiebre → alerta)
  await page.getByRole("button", { name: "Nueva evolución" }).first().click();
  const entry = page.getByRole("dialog", { name: /evolución/i });
  await entry.getByLabel("Temp. (°C)").fill("40,1");
  await entry.getByLabel("FC (lpm)").fill("140");
  await entry.getByRole("button", { name: "Guardar evolución" }).click();
  await expect(page.getByText("Fiebre", { exact: false }).first()).toBeVisible();
  await expect.poll(async () => (await db.stayEntry.findMany({ where: { stayId } })).filter((e) => e.temperatureC === 40.1).length).toBe(1);

  // Indicación y dosis
  await page.getByRole("button", { name: "Indicación" }).click();
  const order = page.getByRole("dialog", { name: "Nueva indicación" });
  await order.getByLabel("Fármaco o indicación").fill(drug);
  await order.getByLabel("Dosis", { exact: true }).fill("250 mg");
  await order.getByRole("button", { name: "Agregar indicación" }).click();
  const give = page.getByRole("button", { name: new RegExp(`^Dar ${drug}`) });
  await expect(give).toBeVisible();
  await give.click();
  await expect.poll(async () => (await db.stayAdministration.findMany({ where: { stayId } })).filter((a) => a.givenAt).length).toBe(1);

  // Cargo de un producto
  await page.getByRole("button", { name: "Cargar productos" }).click();
  const charges = page.getByRole("dialog", { name: "Productos y servicios" });
  const search = charges.getByRole("combobox", { name: "Buscar producto o servicio" });
  await search.fill(prodCode);
  await search.press("Enter");
  await charges.getByRole("button", { name: "Guardar cargos" }).click();
  await expect.poll(async () => (await db.sale.findFirst({ where: { stays: { some: { id: stayId } } }, include: { items: true } }))?.items.length ?? 0).toBe(1);
  await expect(page.locator("#contenido").getByText("Total estimado")).toBeVisible();

  // Alta sin cobrar: el total (tarifa 1 noche + producto) queda a cuenta
  await page.getByRole("button", { name: "Dar el alta" }).first().click();
  const discharge = page.getByRole("dialog", { name: "Dar el alta" });
  await discharge.getByLabel("Evolución").fill("Buena respuesta al tratamiento.");
  await discharge.getByLabel("Diagnóstico").fill(`Gastroenteritis ${tag}`);
  await expect(discharge.getByText(/en la cuenta corriente del cliente/)).toBeVisible();
  await discharge.getByRole("button", { name: "Dar el alta" }).click();
  await expect(page.getByRole("heading", { name: "Informe de alta" })).toBeVisible();

  const stay = await db.stay.findUniqueOrThrow({ where: { id: stayId }, include: { sale: true } });
  expect(stay.status).toBe("DISCHARGED");
  expect(stay.sale?.status).toBe("COMPLETED");
  expect(stay.sale?.totalCents).toBe(25_000_00);
  expect(stay.sale?.balanceCents).toBe(25_000_00);
  expect(await db.event.count({ where: { petId, eventType: { category: "HOSPITALIZATION" } } })).toBe(1);
  expect((await db.product.findFirstOrThrow({ where: { code: prodCode } })).stockMilli).toBe(9_000);
});

test("el informe imprimible muestra los datos de la internación", async ({ page }) => {
  await login(page);
  await page.goto(`/imprimir/internacion/${stayId}`);
  await expect(page.getByText("Informe de alta · Epicrisis")).toBeVisible();
  await expect(page.getByText(petName).first()).toBeVisible();
  await expect(page.getByText(`Gastroenteritis ${tag}`).first()).toBeVisible();
  await expect(page.getByText("Buena respuesta al tratamiento.")).toBeVisible();
  await expect(page.getByRole("cell", { name: drug })).toBeVisible();
});

test("recepción hace el ingreso a guardería pero no puede internar", async ({ page }) => {
  await login(page, "recepcion@sanroque.vet");
  await page.goto("/panel/internacion");
  await expect(page.getByRole("heading", { level: 1, name: "Internación" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Internar", exact: true })).toHaveCount(0);
  // Abrir el ingreso de internación por la URL no muestra el formulario
  await page.goto("/panel/internacion?nuevo=hospitalizacion");
  await expect(page.getByRole("dialog", { name: "Internar paciente" })).toHaveCount(0);

  await page.getByRole("button", { name: "Guardería" }).click();
  const dialog = page.getByRole("dialog", { name: "Ingresar a la guardería" });
  await dialog.getByRole("combobox", { name: "Paciente" }).fill(boardPet);
  await dialog.getByRole("option", { name: new RegExp(boardPet) }).click();
  await dialog.getByRole("button", { name: "Ingresar", exact: true }).click();
  await page.waitForURL((u) => u.pathname.startsWith("/panel/internacion/") && u.pathname.length > 20);
  await expect(page.getByRole("heading", { level: 1, name: boardPet })).toBeVisible();
  const stay = await db.stay.findFirstOrThrow({ where: { pet: { name: boardPet } } });
  expect(stay.kind).toBe("BOARDING");
  expect(stay.status).toBe("ACTIVE");
  // Recepción no indica tratamientos
  await expect(page.getByRole("button", { name: "Indicación" })).toHaveCount(0);
});

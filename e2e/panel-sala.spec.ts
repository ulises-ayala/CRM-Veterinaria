import { expect, test, type Page } from "@playwright/test";
import { PrismaClient } from "@prisma/client";

/** Sala de espera (Fase 13): ingreso desde un turno, urgencia primero y mensajes entre usuarios. Crea datos con etiqueta y los limpia. */
const db = new PrismaClient();
const tag = `E2E${Date.now().toString(36)}`;
const apptPet = `Turni ${tag}`;
const walkPet = `Normi ${tag}`;
const urgPet = `Urgi ${tag}`;
let ownerId = "";
let clinicId = "";
let apptId = "";

async function login(page: Page, email = "admin@sanroque.vet") {
  await page.goto("/login");
  await page.fill("#email", email);
  await page.fill("#password", "demo1234");
  await Promise.all([page.waitForURL(/\/panel/), page.click('button[type="submit"]')]);
}

test.beforeAll(async () => {
  const clinic = await db.clinic.findUniqueOrThrow({ where: { slug: "san-roque" } });
  clinicId = clinic.id;
  const owner = await db.owner.create({ data: { clinicId, firstName: "Prueba", lastName: tag, phone: "+54 9 11 5555-0001" } });
  ownerId = owner.id;
  const pets = [];
  for (const name of [apptPet, walkPet, urgPet]) {
    pets.push(await db.pet.create({ data: { clinicId, name, species: "DOG", sex: "MALE", owners: { create: { ownerId, isPrimary: true } } } }));
  }
  const appt = await db.appointment.create({
    data: { clinicId, petId: pets[0].id, startsAt: new Date(), durationMin: 30, reason: `Control ${tag}`, status: "SCHEDULED" },
  });
  apptId = appt.id;
});

test.afterAll(async () => {
  const pets = await db.pet.findMany({ where: { name: { contains: tag } }, select: { id: true } });
  const ids = pets.map((p) => p.id);
  await db.waitingTicket.deleteMany({ where: { petId: { in: ids } } });
  await db.pet.deleteMany({ where: { id: { in: ids } } });
  await db.owner.deleteMany({ where: { id: ownerId } });
  await db.$disconnect();
});

async function openCheckIn(page: Page) {
  await page.goto("/panel/sala");
  await page.getByRole("button", { name: "Dar ingreso" }).first().click();
  return page.getByRole("dialog", { name: "Dar ingreso" });
}

test("dar ingreso desde un turno, llamar, empezar y terminar deja el turno atendido", async ({ page }) => {
  await login(page);
  const dialog = await openCheckIn(page);
  await dialog.getByRole("button", { name: `Dar ingreso a ${apptPet}` }).click();
  await expect(page.getByText(`${apptPet} está en la sala`)).toBeVisible();
  await page.keyboard.press("Escape");

  const card = page.getByRole("article", { name: `${apptPet}: En espera` });
  await expect(card).toBeVisible();
  await card.getByRole("button", { name: "Llamar" }).click();
  const called = page.getByRole("article", { name: `${apptPet}: Llamado` });
  await called.getByRole("button", { name: "Empezar" }).click();
  const inProgress = page.getByRole("article", { name: `${apptPet}: En atención` });
  await inProgress.getByRole("button", { name: "Terminar" }).click();

  await expect.poll(async () => (await db.appointment.findUniqueOrThrow({ where: { id: apptId } })).status).toBe("DONE");
});

test("un ingreso urgente sin turno pasa primero", async ({ page }) => {
  await login(page);
  const walk = async (name: string, urgent: boolean) => {
    const dialog = await openCheckIn(page);
    await dialog.getByText("Sin turno", { exact: true }).click();
    await dialog.getByRole("combobox", { name: "Mascota" }).fill(name);
    await dialog.getByRole("option", { name: new RegExp(name) }).click();
    if (urgent) await dialog.getByText("Es una urgencia").click();
    await dialog.getByRole("button", { name: "Dar ingreso", exact: true }).click();
    await expect(page.getByText(`${name} está en la sala`)).toBeVisible();
    await page.keyboard.press("Escape");
  };
  await walk(walkPet, false);
  await walk(urgPet, true);

  // El toast llega antes de que la cola se refresque: se recarga y se espera a que estén los dos antes de leer el orden.
  await page.goto("/panel/sala");
  await expect(page.locator(`article[aria-label="${urgPet}: En espera"]`)).toBeVisible();
  await expect(page.locator(`article[aria-label="${walkPet}: En espera"]`)).toBeVisible();
  const titles = page.locator("article[aria-label$=': En espera']");
  const labels = await titles.evaluateAll((els) => els.map((e) => e.getAttribute("aria-label") ?? ""));
  const mine = labels.filter((l) => l.includes(tag));
  expect(mine[0]).toContain(urgPet);
  expect(mine[1]).toContain(walkPet);
});

test("un mensaje de un usuario le llega a otro", async ({ browser }) => {
  const ticket = await db.waitingTicket.findFirstOrThrow({ where: { pet: { name: urgPet } } });
  const a = await browser.newContext();
  const b = await browser.newContext();
  const pa = await a.newPage();
  const pb = await b.newPage();
  await login(pa, "admin@sanroque.vet");
  await login(pb, "recepcion@sanroque.vet");
  await pa.goto("/panel/sala");
  await pa.getByRole("button", { name: `Abrir detalle de ${urgPet}` }).click();
  const text = `Pasá con ${urgPet}`;
  await pa.getByPlaceholder("Escribí un mensaje…").fill(text);
  await pa.getByRole("button", { name: "Enviar mensaje" }).click();
  await expect(pa.getByText(text, { exact: true })).toBeVisible();

  await expect.poll(async () => (await db.waitingMessage.count({ where: { ticketId: ticket.id } }))).toBe(1);
  await pb.goto("/panel/sala");
  await pb.getByRole("button", { name: `Abrir detalle de ${urgPet}` }).click();
  await expect(pb.getByText(text, { exact: true })).toBeVisible();
  await a.close();
  await b.close();
});

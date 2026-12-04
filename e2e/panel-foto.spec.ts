import { expect, test, type Page } from "@playwright/test";
import { PrismaClient } from "@prisma/client";
import { rm } from "node:fs/promises";
import path from "node:path";

/** Foto de la mascota subida desde el panel: se sirve solo con sesión. Limpia lo que crea. */
const db = new PrismaClient();
const petName = `Foto ${Date.now().toString(36)}`;
let petId = "";

async function login(page: Page) {
  await page.goto("/login");
  await page.fill("#email", "admin@sanroque.vet");
  await page.fill("#password", "demo1234");
  await Promise.all([page.waitForURL(/\/panel/), page.click('button[type="submit"]')]);
}

test.beforeAll(async () => {
  const clinic = await db.clinic.findUniqueOrThrow({ where: { slug: "san-roque" } });
  const pet = await db.pet.create({ data: { clinicId: clinic.id, name: petName, species: "DOG", sex: "FEMALE" } });
  petId = pet.id;
});

test.afterAll(async () => {
  const pet = await db.pet.findUnique({ where: { id: petId } });
  if (pet?.photoUrl?.startsWith("/media/pets/")) {
    await rm(path.join(process.cwd(), "storage", "pet-photos", pet.photoUrl.replace("/media/pets/", "")), { force: true });
  }
  await db.pet.deleteMany({ where: { id: petId } });
  await db.$disconnect();
});

test("subir una foto desde la galería: se guarda, se ve y solo se sirve con sesión", async ({ page, browser }) => {
  await login(page);
  await page.goto(`/panel/mascotas/${petId}`);
  const header = page.locator("header").filter({ has: page.getByRole("heading", { level: 1, name: petName }) });
  await expect(header.locator("img")).toHaveCount(0);

  await page.getByTestId("pet-photo-gallery-input").setInputFiles("e2e/fixtures/perro.jpg");
  await expect(page.getByText("Foto guardada")).toBeVisible();
  await expect(header.locator("img")).toHaveAttribute("src", /^\/media\/pets\//, { timeout: 15_000 });
  const src = (await header.locator("img").getAttribute("src"))!;

  // Con sesión: 200 y WebP
  const ok = await page.request.get(src);
  expect(ok.status()).toBe(200);
  expect(ok.headers()["content-type"]).toBe("image/webp");

  // Sin sesión: 404
  const anon = await browser.newContext({ baseURL: "http://localhost:3100" });
  const denied = await anon.request.get(src);
  expect(denied.status()).toBe(404);
  await anon.close();

  // Quitar la foto vuelve al ícono
  await header.getByRole("button", { name: /Cambiar la foto/ }).click();
  await page.getByRole("menuitem", { name: "Quitar foto" }).click();
  await expect(page.getByText("Foto quitada")).toBeVisible();
  await expect(header.locator("img")).toHaveCount(0);
});

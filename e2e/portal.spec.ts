import { expect, test, type Page } from "@playwright/test";
import { PrismaClient } from "@prisma/client";

const SLUG = "san-roque";
const OWNER_EMAIL = "dueno@demo.vet";

const db = new PrismaClient();
test.afterAll(async () => {
  await db.$disconnect();
});

/** Pide el link mágico (en demo se muestra en pantalla) y devuelve su URL sin canjearlo. */
async function requestLink(page: Page, email = OWNER_EMAIL) {
  await page.goto(`/c/${SLUG}/portal`);
  await page.getByLabel("Tu email").fill(email);
  await page.getByRole("button", { name: /Enviarme el enlace/ }).click();
  await expect(page.getByRole("heading", { name: "Revisá tu correo" })).toBeVisible();
  return page;
}

async function login(page: Page) {
  await requestLink(page);
  await page.getByRole("link", { name: /Entrar a mis mascotas/ }).click();
  await page.getByRole("button", { name: /Entrar a mis mascotas/ }).click();
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Carolina");
}

test("el dueño demo pide su link, entra, ve sus mascotas y abre una ficha", async ({ page }) => {
  await login(page);
  const cards = page.locator(`a[href^="/c/${SLUG}/portal/mascotas/"]`);
  await expect(cards).toHaveCount(3);
  await expect(page.getByRole("heading", { name: "Luna" })).toBeVisible();
  await expect(page.getByRole("link", { name: /Escribinos/ }).first()).toBeVisible();

  await page.getByRole("link", { name: /Luna/ }).first().click();
  await expect(page.getByRole("heading", { level: 1, name: "Luna" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Historia clínica" })).toBeVisible();
  await page.getByRole("tab", { name: /Próximas citas/ }).click();
  await expect(page.getByRole("heading", { name: "Próximas citas" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Historia clínica" })).toBeHidden();
  await expect(page.getByRole("link", { name: /Escribinos/ }).first()).toBeVisible();

  await page.getByRole("button", { name: "Salir del portal" }).click();
  await expect(page.getByRole("button", { name: /Enviarme el enlace/ })).toBeVisible();
});

test("una mascota ajena devuelve 404 aunque el dueño esté logueado", async ({ page }) => {
  const foreign = await db.pet.findFirstOrThrow({ where: { name: "Thor", clinic: { slug: SLUG } } });
  await login(page);
  // La ruta tiene loading.tsx: Next ya mandó el 200 al empezar el streaming, así que se
  // verifica lo que importa — que se muestra el "no encontrado" y NINGÚN dato de la mascota.
  await page.goto(`/c/${SLUG}/portal/mascotas/${foreign.id}`);
  await expect(page.getByText("No encontramos esa página")).toBeVisible();
  await expect(page.getByRole("heading", { name: foreign.name })).toHaveCount(0);
});

test("sin sesión, la ficha de una mascota redirige al ingreso", async ({ page }) => {
  const pet = await db.pet.findFirstOrThrow({ where: { name: "Luna", clinic: { slug: SLUG } } });
  await page.goto(`/c/${SLUG}/portal/mascotas/${pet.id}`);
  await expect(page).toHaveURL(new RegExp(`/c/${SLUG}/portal/?$`));
  await expect(page.getByLabel("Tu email")).toBeVisible();
});

test("el enlace mágico es de un solo uso", async ({ page }) => {
  await requestLink(page);
  const href = await page.getByRole("link", { name: /Entrar a mis mascotas/ }).getAttribute("href");
  expect(href).toContain("/portal/acceso?token=");
  await page.goto(href!);
  await page.getByRole("button", { name: /Entrar a mis mascotas/ }).click();
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Carolina");
  await page.context().clearCookies();
  await page.goto(href!);
  await page.getByRole("button", { name: /Entrar a mis mascotas/ }).click();
  await expect(page.getByRole("heading", { name: "Este enlace ya no sirve" })).toBeVisible();
});

test("un email desconocido recibe el mismo mensaje neutro y ningún enlace", async ({ page }) => {
  await requestLink(page, "nadie@ejemplo.com");
  await expect(page.getByText(/Si ese email está registrado/)).toBeVisible();
  await expect(page.getByRole("link", { name: /Entrar a mis mascotas/ })).toHaveCount(0);
});

test("una clínica que no existe devuelve 404", async ({ page }) => {
  const res = await page.goto("/c/no-existe/portal");
  expect(res?.status()).toBe(404);
});

test("recepción genera el enlace desde la ficha del dueño y el dueño entra sin email", async ({ page, browser }) => {
  const owner = await db.owner.findFirstOrThrow({ where: { email: OWNER_EMAIL, clinic: { slug: SLUG } } });
  await page.goto("/login");
  await page.fill("#email", "admin@sanroque.vet");
  await page.fill("#password", "demo1234");
  await Promise.all([page.waitForURL(/\/panel/), page.click('button[type="submit"]')]);

  await page.goto(`/panel/duenos/${owner.id}`);
  await page.getByRole("button", { name: "Acceso al portal" }).click();
  await expect(page.getByRole("img", { name: /Código QR/ })).toBeVisible();
  const wa = await page.getByRole("link", { name: /Enviar por WhatsApp/ }).getAttribute("href");
  const text = new URL(wa!).searchParams.get("text") ?? "";
  const link = text.match(/https?:\/\/\S+/)?.[0];
  expect(link).toContain(`/c/${SLUG}/portal/acceso?token=`);

  // El dueño, en su propio celular (sin la sesión de la veterinaria)
  const ownerCtx = await browser.newContext();
  const ownerPage = await ownerCtx.newPage();
  await ownerPage.goto(link!);
  await ownerPage.getByRole("button", { name: /Entrar a mis mascotas/ }).click();
  await expect(ownerPage.getByRole("heading", { level: 1 })).toContainText(owner.firstName);
  await ownerCtx.close();
});

test("la dirección corta de la clínica lleva al portal", async ({ page }) => {
  await page.goto(`/c/${SLUG}`);
  await expect(page).toHaveURL(new RegExp(`/c/${SLUG}/portal/?$`));
  await expect(page.getByText(/Pedile tu enlace a/)).toBeVisible();
});

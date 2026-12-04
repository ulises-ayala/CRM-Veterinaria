// Capturas reales del producto para el landing (panel + portal del dueño), en webp optimizado.
// Uso: node scripts/product-shots.mjs   (requiere el dev server en :3000 con la base demo cargada)
import { chromium } from "@playwright/test";
import { mkdir } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

const BASE = process.env.BASE_URL ?? "http://localhost:3000";
const OUT = path.resolve("public/images/product");
const DESKTOP = { width: 1360, height: 850 };
const MOBILE = { width: 390, height: 844 };
const opts = { locale: "es-AR", timezoneId: "America/Argentina/Buenos_Aires", deviceScaleFactor: 2, reducedMotion: "reduce" };

await mkdir(OUT, { recursive: true });

async function save(page, name, { fullPage = false } = {}) {
  await page.addStyleTag({ content: "nextjs-portal{display:none!important}" });
  await page.waitForLoadState("networkidle");
  await page.waitForTimeout(600);
  const png = await page.screenshot({ fullPage });
  const info = await sharp(png).webp({ quality: 82 }).toFile(path.join(OUT, `${name}.webp`));
  console.log(`✓ ${name}.webp  ${info.width}x${info.height}  ${(info.size / 1024).toFixed(0)} KB`);
}

const browser = await chromium.launch();
try {
  const desktop = await browser.newContext({ ...opts, viewport: DESKTOP });
  const page = await desktop.newPage();
  await page.goto(`${BASE}/login`, { waitUntil: "networkidle" });
  await page.fill("#email", "admin@sanroque.vet");
  await page.fill("#password", "demo1234");
  await Promise.all([page.waitForURL(/\/panel/, { timeout: 60_000 }), page.click('button[type="submit"]')]);

  await page.goto(`${BASE}/panel`, { waitUntil: "networkidle", timeout: 90_000 });
  await save(page, "panel-inicio");

  await page.goto(`${BASE}/panel/mascotas`, { waitUntil: "networkidle", timeout: 90_000 });
  const href = await page.locator('a[href^="/panel/mascotas/"]').first().getAttribute("href");
  await page.goto(`${BASE}${href}`, { waitUntil: "networkidle", timeout: 90_000 });
  await save(page, "panel-ficha");

  await page.goto(`${BASE}/panel/agenda`, { waitUntil: "networkidle", timeout: 90_000 });
  await save(page, "panel-agenda");

  await page.goto(`${BASE}/panel/recordatorios`, { waitUntil: "networkidle", timeout: 90_000 });
  await save(page, "panel-recordatorios");
  await desktop.close();

  const mobile = await browser.newContext({ ...opts, viewport: MOBILE, isMobile: true, hasTouch: true });
  const m = await mobile.newPage();
  await m.goto(`${BASE}/c/san-roque/portal`, { waitUntil: "networkidle" });
  await m.fill("#owner-email", "dueno@demo.vet");
  await m.click('button[type="submit"]');
  await m.getByRole("link", { name: /Entrar a mis mascotas/ }).click();
  await m.getByRole("button", { name: /Entrar a mis mascotas/ }).click();
  await m.waitForURL(/\/c\/san-roque\/portal\/?$/, { timeout: 60_000 });
  await save(m, "portal-movil");
  await mobile.close();
} finally {
  await browser.close();
}

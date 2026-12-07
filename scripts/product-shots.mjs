// Capturas reales del producto para el landing (panel + portal del dueño), en webp optimizado.
// Uso: node scripts/product-shots.mjs [nombre …]   (requiere el dev server en :3000 con la base demo cargada)
// Sin argumentos genera todas; con nombres (ej. `sala caja`) solo esas.
import { chromium } from "@playwright/test";
import { mkdir } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

const BASE = process.env.BASE_URL ?? "http://localhost:3000";
const OUT = path.resolve("public/images/product");
const DESKTOP = { width: 1360, height: 850 };
const MOBILE = { width: 390, height: 844 };
const opts = { locale: "es-AR", timezoneId: "America/Argentina/Buenos_Aires", deviceScaleFactor: 2, reducedMotion: "reduce" };

const ONLY = process.argv.slice(2);
const want = (name) => ONLY.length === 0 || ONLY.includes(name);

await mkdir(OUT, { recursive: true });

async function save(page, name, { fullPage = false, scrollY = 0 } = {}) {
  await page.addStyleTag({ content: "nextjs-portal{display:none!important}" });
  await page.waitForLoadState("networkidle");
  await page.waitForTimeout(600);
  if (scrollY) {
    // Scroll en pasos para que los gráficos (que se dibujan al entrar en pantalla) terminen de animar
    await page.evaluate(async (y) => {
      for (let i = 1; i <= 6; i++) { window.scrollTo(0, (y * i) / 6); await new Promise((r) => setTimeout(r, 120)); }
    }, scrollY);
    await page.waitForTimeout(1500);
  }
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

  const go = (url) => page.goto(`${BASE}${url}`, { waitUntil: "networkidle", timeout: 90_000 });

  if (want("panel-inicio")) { await go("/panel"); await save(page, "panel-inicio"); }

  if (want("panel-ficha")) {
    await go("/panel/mascotas");
    const href = await page.locator('a[href^="/panel/mascotas/"]').first().getAttribute("href");
    await go(href);
    await save(page, "panel-ficha");
  }

  if (want("panel-agenda")) { await go("/panel/agenda"); await save(page, "panel-agenda"); }
  if (want("panel-recordatorios")) { await go("/panel/recordatorios"); await save(page, "panel-recordatorios"); }

  // --- Módulos nuevos (sección "Todo Huella, por módulo" del landing) ---
  if (want("panel-sala")) { await go("/panel/sala"); await save(page, "panel-sala"); }
  if (want("panel-internacion")) { await go("/panel/internacion"); await save(page, "panel-internacion"); }
  if (want("panel-internacion-detalle")) {
    await go("/panel/internacion");
    const href = await page.locator('a[href^="/panel/internacion/"]').nth(1).getAttribute("href");
    await go(href);
    await save(page, "panel-internacion-detalle");
  }
  if (want("panel-venta")) {
    // Carrito armado en el cliente: no se guarda nada hasta cobrar
    await go("/panel/ventas/nueva");
    const search = page.getByPlaceholder(/Escaneá un código o buscá por nombre/);
    for (const q of ["Alimento", "Shampoo", "Consulta"]) {
      await search.fill(q);
      await page.waitForTimeout(500);
      await search.press("Enter");
      await page.waitForTimeout(300);
    }
    await page.waitForTimeout(6000); // que se vaya el toast de "agregado"
    await save(page, "panel-venta");
  }
  if (want("panel-inventario")) { await go("/panel/inventario"); await save(page, "panel-inventario"); }
  if (want("panel-caja")) { await go("/panel/caja"); await save(page, "panel-caja"); }
  if (want("panel-cuentas")) { await go("/panel/caja/cuentas"); await save(page, "panel-cuentas"); }
  if (want("panel-estadisticas")) { await go("/panel/estadisticas"); await save(page, "panel-estadisticas", { scrollY: 300 }); }
  if (want("panel-reportes")) { await go("/panel/estadisticas?vista=reportes"); await save(page, "panel-reportes"); }
  if (want("panel-analisis")) { await go("/panel/estadisticas?vista=analisis"); await save(page, "panel-analisis"); }
  await desktop.close();

  if (want("portal-movil")) {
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
  }
} finally {
  await browser.close();
}

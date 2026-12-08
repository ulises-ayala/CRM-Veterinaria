// Capturas de pantalla para verificación visual.
// Uso: npm run shots -- /panel /panel/mascotas [--first-pet] [--no-login] [--owner[=slug]]
// Requiere el dev server corriendo (npm run dev). BASE_URL opcional (default http://localhost:3000).
// SHOTS_THEME=dark captura en modo oscuro (archivos *.dark.png).
import { chromium } from "@playwright/test";
import { mkdir } from "node:fs/promises";
import path from "node:path";

const BASE = process.env.BASE_URL ?? "http://localhost:3000";
const OUT = path.resolve("screenshots");
const THEME = process.env.SHOTS_THEME === "dark" ? "dark" : "light";
const args = process.argv.slice(2);
const noLogin = args.includes("--no-login");
const firstPet = args.includes("--first-pet");
// --owner[=slug]: entra al portal como dueño demo (link mágico en DEMO_MODE) en vez de loguearse al panel.
const ownerArg = args.find((a) => a.startsWith("--owner"));
const ownerSlug = ownerArg ? (ownerArg.split("=")[1] ?? "san-roque") : null;
const ownerEmail = process.env.SHOTS_OWNER_EMAIL ?? "dueno@demo.vet";
// Git Bash convierte "/panel" en "C:/Program Files/Git/panel": deshacerlo. También acepta "panel" sin barra.
const routes = args
  .filter((a) => !a.startsWith("--"))
  .map((a) => a.replace(/\\/g, "/").replace(/^[A-Za-z]:\/.*?\/Git(?=\/)/i, ""))
  .map((a) => (a.startsWith("/") ? a : `/${a}`));
if (routes.length === 0 && !firstPet) routes.push("/panel");

const VIEWPORTS = {
  desktop: { width: 1440, height: 900 },
  mobile: { width: 375, height: 812 },
};

const slug = (r) => (r === "/" ? "home" : r.replace(/^\//, "").replace(/[\/\[\]?=&]+/g, "_"));

await mkdir(OUT, { recursive: true });
const browser = await chromium.launch();
const saved = [];

try {
  for (const [name, viewport] of Object.entries(VIEWPORTS)) {
    const context = await browser.newContext({
      viewport,
      locale: "es-AR",
      timezoneId: "America/Argentina/Buenos_Aires",
      deviceScaleFactor: name === "mobile" ? 2 : 1,
      reducedMotion: "reduce",
      colorScheme: THEME,
    });
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (m) => m.type() === "error" && errors.push(m.text()));

    if (ownerSlug) {
      await page.goto(`${BASE}/c/${ownerSlug}/portal`, { waitUntil: "networkidle" });
      await page.fill("#owner-email", ownerEmail);
      await page.click('button[type="submit"]');
      await page.getByRole("link", { name: /Entrar a mis mascotas/ }).click();
      await page.getByRole("button", { name: /Entrar a mis mascotas/ }).click();
      await page.waitForURL(new RegExp(`/c/${ownerSlug}/portal/?$`), { timeout: 60_000 });
    } else if (!noLogin) {
      await page.goto(`${BASE}/login`, { waitUntil: "networkidle" });
      await page.fill("#email", process.env.SHOTS_EMAIL ?? "admin@sanroque.vet");
      await page.fill("#password", process.env.SHOTS_PASSWORD ?? "demo1234");
      await Promise.all([
        page.waitForURL(/\/panel/, { timeout: 60_000 }),
        page.click('button[type="submit"]'),
      ]);
    }

    const targets = [...routes];
    if (firstPet) {
      await page.goto(ownerSlug ? `${BASE}/c/${ownerSlug}/portal` : `${BASE}/panel/mascotas`, { waitUntil: "networkidle" });
      const href = ownerSlug
        ? await page.locator(`a[href^="/c/${ownerSlug}/portal/mascotas/"]`).first().getAttribute("href")
        : await page.locator('a[href^="/panel/mascotas/"]').first().getAttribute("href");
      if (href) targets.push(href);
    }

    for (const route of targets) {
      await page.goto(`${BASE}${route}`, { waitUntil: "networkidle", timeout: 90_000 });
      // Ocultar el indicador de Next.js en dev (tapa contenido en las capturas).
      await page.addStyleTag({ content: "nextjs-portal{display:none!important}" });
      // Recorrer la página para que carguen las imágenes lazy antes de la captura completa.
      await page.evaluate(async () => {
        for (let y = 0; y < document.body.scrollHeight; y += window.innerHeight) {
          window.scrollTo(0, y);
          await new Promise((r) => setTimeout(r, 120));
        }
        window.scrollTo(0, 0);
      });
      await page.waitForLoadState("networkidle");
      await page.waitForTimeout(400);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      const file = path.join(OUT, `${slug(route)}.${name}${THEME === "dark" ? ".dark" : ""}.png`);
      await page.screenshot({ path: file, fullPage: true });
      saved.push(file);
      console.log(`✓ ${name.padEnd(7)} ${route}${overflow > 0 ? `  ⚠ desborde horizontal ${overflow}px` : ""}`);
    }
    if (errors.length) console.log(`⚠ errores de consola (${name}):\n  ${[...new Set(errors)].join("\n  ")}`);
    await context.close();
  }
} finally {
  await browser.close();
}
console.log(`\n${saved.length} capturas en ${OUT}`);

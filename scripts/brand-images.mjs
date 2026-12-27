/**
 * Genera las imágenes de marca de Huella a partir del isologo (components/ui/logo.tsx) y los tokens de globals.css:
 *  - public/images/brand/vista-previa.jpg  1200×630, la que muestran WhatsApp y las redes al compartir el link
 *  - src/app/favicon.ico, src/app/icon.png, src/app/apple-icon.png
 * Uso: node scripts/brand-images.mjs
 */
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { chromium } from "@playwright/test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { BellRing, PawPrint } from "lucide-react";

const b64 = async (f) => (await readFile(f)).toString("base64");
const font = await b64("node_modules/@fontsource-variable/urbanist/files/urbanist-latin-wght-normal.woff2");
const luna = await b64("public/images/pets/luna.webp");
const icon = (Icon, size, strokeWidth = 1.75) => renderToStaticMarkup(createElement(Icon, { size, strokeWidth }));

const base = `<style>
@font-face { font-family: Urbanist; font-weight: 100 900; src: url(data:font/woff2;base64,${font}) format("woff2"); }
* { box-sizing: border-box; margin: 0; }
:root { --ink: oklch(0.2 0.006 250); --ink-2: oklch(0.39 0.012 250); --fg: oklch(0.98 0.003 250); --brand: #4aa8e8; }
body { font-family: Urbanist; color: var(--ink); -webkit-font-smoothing: antialiased; }
.mark { display: grid; place-items: center; border-radius: 50%; background: var(--ink); color: var(--fg); }
</style>`;

const preview = `${base}<style>
body { width: 1200px; height: 630px; padding: 60px 64px; display: grid; grid-template-columns: 1fr 400px; gap: 48px; overflow: hidden;
  background: linear-gradient(180deg, color-mix(in oklch, var(--brand) 14%, #98abc0), #c4cfd9 48%, #e9ecef); }
.copy { display: flex; flex-direction: column; justify-content: space-between; }
.logo { display: flex; align-items: center; gap: 20px; font-size: 52px; font-weight: 500; letter-spacing: -.03em; }
h1 { font-size: 88px; line-height: .98; font-weight: 500; letter-spacing: -.045em; }
h1 span { color: var(--ink-2); }
.sub { font-size: 33px; font-weight: 500; color: var(--ink-2); letter-spacing: -.01em; }
.card { position: relative; border-radius: 44px; padding: 14px; background: rgb(255 255 255 / .62); border: 2px solid rgb(255 255 255 / .85); box-shadow: 0 30px 60px -30px rgb(15 23 42 / .45); }
.photo { width: 100%; height: 100%; border-radius: 32px; object-fit: cover; object-position: 50% 30%; display: block; }
.note { position: absolute; left: -52px; right: 34px; bottom: 40px; display: flex; align-items: center; gap: 16px; padding: 14px 22px 14px 14px; border-radius: 30px; background: #fff; box-shadow: 0 20px 40px -18px rgb(15 23 42 / .45); }
.note i { display: grid; place-items: center; flex: none; width: 64px; height: 64px; border-radius: 50%; background: color-mix(in oklch, var(--brand) 20%, white); color: color-mix(in oklch, var(--brand) 52%, black); }
.note b { display: block; font-size: 28px; font-weight: 600; letter-spacing: -.02em; white-space: nowrap; }
.note small { font-size: 23px; font-weight: 500; color: var(--ink-2); white-space: nowrap; }
</style>
<div class="copy">
  <div class="logo"><span class="mark" style="width:84px;height:84px">${icon(PawPrint, 42, 2.1)}</span>Huella</div>
  <h1>Que no se te pase <span>ninguna vacuna.</span></h1>
  <p class="sub">Gestión para veterinarias</p>
</div>
<div class="card"><img class="photo" src="data:image/webp;base64,${luna}">
  <div class="note"><i>${icon(BellRing, 32)}</i><div><b>A Luna le toca vacuna</b><small>Avisale a su dueña</small></div></div>
</div>`;

/** Isologo: círculo con aire transparente (pestañas) o cuadrado lleno (iPhone recorta las esquinas solo). */
const mark = (px, full) => `${base}<style>body { width: ${px}px; height: ${px}px; background: transparent; }</style>
<span class="mark" style="width:${px}px;height:${px}px;${full ? "border-radius:0" : ""}">${icon(PawPrint, Math.round(px * (full ? 0.54 : 0.64)), px <= 32 ? 2.6 : 2.2)}</span>`;

/** .ico con PNG adentro (lo leen todos los navegadores actuales). */
function ico(images) {
  const head = Buffer.alloc(6 + 16 * images.length);
  head.writeUInt16LE(1, 2);
  head.writeUInt16LE(images.length, 4);
  let offset = head.length;
  images.forEach(({ px, png }, i) => {
    const at = 6 + 16 * i;
    head.writeUInt8(px, at);
    head.writeUInt8(px, at + 1);
    head.writeUInt16LE(1, at + 4);
    head.writeUInt16LE(32, at + 6);
    head.writeUInt32LE(png.length, at + 8);
    head.writeUInt32LE(offset, at + 12);
    offset += png.length;
  });
  return Buffer.concat([head, ...images.map((x) => x.png)]);
}

const browser = await chromium.launch();
const page = await browser.newPage();
async function shot(html, width, height, options) {
  await page.setViewportSize({ width, height });
  await page.setContent(html);
  await page.evaluate(() => Promise.all([document.fonts.load("500 20px Urbanist"), ...[...document.images].map((i) => i.decode())]));
  return page.screenshot(options);
}
const png = (px, full = false) => shot(mark(px, full), px, px, { omitBackground: true });

await mkdir("public/images/brand", { recursive: true });
await writeFile("public/images/brand/vista-previa.jpg", await shot(preview, 1200, 630, { type: "jpeg", quality: 88 }));
await writeFile("src/app/icon.png", await png(192));
await writeFile("src/app/apple-icon.png", await png(180, true));
const sizes = [];
for (const px of [16, 32, 48]) sizes.push({ px, png: await png(px) });
await writeFile("src/app/favicon.ico", ico(sizes));
await browser.close();
console.log("Imágenes de marca generadas.");

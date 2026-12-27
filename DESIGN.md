# DESIGN.md — Huella (v3 · "Cristal clínico")

Sistema de diseño de Huella. **Es la fuente de verdad visual**: toda pantalla nueva usa estos tokens y componentes. Si algo no está acá, primero se agrega acá (y en `src/app/globals.css`), después se usa.

> **v3 reemplaza a v2.** La v2 ("consultorio editorial": papel hueso con grano, sidebar navy, Plus Jakarta en negrita) seguía viéndose pesada y "plasticosa". La v3 toma como referencia el proyecto *Dental Clinic CRM Dashboard* (Behance, Bdentist): **fondo acero degradado, paneles de vidrio claro con canto blanco, tipografía liviana y grande, píldoras de tinta**. Moderno, cristalino y profesional, sin perder la calidez de las fotos de los pacientes.

---

## 1. Producto y personalidad

- **Qué es**: gestión integral para veterinarias (historia clínica, agenda, sala, internación, ventas, caja, estadísticas, recordatorios y portal de dueños). Se vende a varias clínicas; cada una pone su nombre, logo y color.
- **Quién lo usa**:
  - *Panel*: recepción y veterinarios, en el mostrador, entre consulta y consulta. Apurados, interrumpidos, a veces en tablet. → Escaneable, acciones a un clic, **flujos guiados que no hacen pensar**.
  - *Portal*: dueños de mascotas, desde el celular, de vez en cuando. → Cálido, emotivo (es SU mascota), simple, cero jerga.
- **Personalidad**: clara · precisa · serena · confiable. Como un consultorio moderno con mucha luz: vidrio, acero, tinta, y las fotos de los pacientes como único elemento "cálido".
- **Anti-referencias**: admin de plantilla (gris + azul + tablas densas), glassmorphism de Dribbble (blur violeta, bordes neón, transparencias ilegibles), app infantil (patitas y colores chillones), software hospitalario frío y gris.

## 2. Principios v3

1. **Luz y profundidad, no sombras.** El fondo es un degradé acero (`bg-top` → `bg`). Encima flotan **paneles de vidrio claro** (`surface` translúcido) con un **canto blanco de 1px** (`edge`). La profundidad sale del contraste entre el acero y el vidrio, no de sombras.
2. **Paneles para agrupar.** A diferencia de v2, las secciones del panel sí viven en paneles (`.glass`), separados por huecos de 12–16px donde se ve el degradé. Dentro de un panel, filetes finos (`line`) y zonas hundidas (`sunken`).
3. **Tinta como acción.** El CTA principal, el ítem activo de navegación y los filtros seleccionados son **píldoras de tinta** (`ink`) con texto blanco. Los botones secundarios son píldoras/círculos blancos.
4. **La marca como acento, no como pintura.** `brand` (de `clinic.primaryColor`) cumple el papel del "periwinkle" de la referencia: chips suaves, la tarjeta "Siguiente turno", gráficos, foco, selección, el tinte del degradé. Nunca fondos de página enteros ni bloques grandes de color saturado.
5. **Tipografía liviana y grande.** Urbanist. Títulos y números grandes en peso 400–500, apretados; una segunda parte en gris (`ink-3`) para jerarquía ("Buenas tardes, **Laura**" / "$ 36.900**,00**").
6. **Vidrio con criterio.** `backdrop-blur` solo en lo que se superpone a contenido (sidebar, topbar fija, diálogos, menús, barras flotantes). Los paneles en reposo son translúcidos sin blur (sobre un degradé liso el blur no se ve y cuesta rendimiento).
7. **Legibilidad primero.** Todo texto sobre vidrio o acero cumple AA. Nada de texto gris claro sobre la zona acero del degradé: ahí va `ink` o `ink-2`.

## 3. Color

| Token | Valor de referencia | Uso |
|---|---|---|
| `bg-top` / `bg-mid` / `bg` | acero `#98ABC0` (con 14% de marca) → `#C3CFD9` → `#E8EBEE` | Degradé del fondo de la app (vertical, ~0 → 200px → 560px; después `bg` liso) |
| `surface` | `oklch(0.985 0.003 250 / 0.74)` (vidrio claro, ≈ `#F6F7F8`) | Paneles, cards de objetos, diálogos (con blur), inputs anidados |
| `surface-solid` | `oklch(0.978 0.003 250)` | Cuando el fondo de atrás no es el degradé (impresión, tooltips sobre gráficos) |
| `edge` | `oklch(1 0 0 / 0.78)` | **Canto blanco** de 1px de paneles, píldoras blancas y vidrio |
| `sunken` | `oklch(0.2 0.02 250 / 0.05)` | Zonas hundidas dentro de un panel: filas hover, chips neutros, pistas de segmented |
| `line` / `line-strong` | `oklch(0.2 0.02 250 / 0.09)` / `/ 0.16` | Filetes / bordes de controles |
| `field` | `oklch(1 0 0 / 0.82)` | Fondo de inputs, buscador y botones secundarios |
| `ink` / `ink-2` / `ink-3` | `oklch(0.2 0.006 250)` (≈ `#151718`) / `oklch(0.39 0.012 250)` / `oklch(0.49 0.014 250)` | Texto. `ink` también es el color de acción (píldoras). |
| `night` / `night-2` / `night-fg` / `night-fg-2` | `oklch(0.2 0.006 250)` / `oklch(0.27 0.008 250)` / `oklch(0.98 0.003 250)` / `oklch(0.76 0.01 250)` | **Tinta en bloque**: footer del landing, tooltips, bloques destacados oscuros, píldoras de acción |
| `brand` + escala `50…800` | desde `clinic.primaryColor` (San Roque `#4aa8e8`) | Acento (ver principio 4). `brand-fg` por luminancia (`readableOn`). Texto de marca sobre claro: `brand-700/800`. |
| `apricot` (= *manteca*) | `oklch(0.92 0.12 95)` + `apricot-soft` `oklch(0.965 0.055 95)` + `apricot-ink` `oklch(0.44 0.09 80)` | Pendientes, contadores de la navegación, resaltados. Nombre histórico: el token se sigue llamando `apricot`. |
| `danger` (= *brasa*) / `warn` / `ok` / `info` (+`-ink`, `-soft`) | brasa `oklch(0.6 0.17 42)` (≈ `#D4571D`) | Estados semánticos. Siempre con texto o ícono. Vencidos = brasa. |

**Tonos de especie** — fondo detrás de la foto y fallback: perro ámbar, gato terracota, ave turquesa, conejo malva, roedor trigo, reptil salvia (`--sp-*`, cada uno con su `-ink`). Definidos en `globals.css` y `src/components/ui/avatar.tsx`.

Reglas:
- Nunca hardcodear el hex de marca; probar con verde, violeta y naranja (Configuración tiene presets).
- Contraste mínimo AA en todo texto. Sobre la zona acero (primeros ~200px), solo `ink`/`ink-2`.
- Sin colores "neón" ni degradés de marca saturados. Los únicos degradés: el fondo acero, la tarjeta de acento (`.glass-accent`) y el degradé del hero del landing.

### 3.1 Modo oscuro ("Cristal nocturno")

- Se activa con la clase `.dark` en `<html>`. Por defecto sigue al sistema; la elección manual queda en `localStorage` (`huella-theme`). El script de `<head>` (`src/components/theme/theme-script.ts`) la aplica antes de pintar. Las hojas de `/imprimir` quedan siempre claras.
- Selector: `ThemeToggle` (círculo luna/sol) en el nav del landing, el login y el portal. En el panel está en el menú de la cuenta.
- Los tokens se redefinen en `.dark` dentro de `globals.css`:
  - Fondo grafito azulado, vidrio oscuro con canto `oklch(1 0 0 / 0.09)`.
  - La tinta (`night`) se invierte: las acciones son píldoras claras.
  - Los `-soft` pasan a tintes oscuros y los `-ink` a claros.
  - `brand-600/700/800` van hacia el claro, porque se usan como texto.
- `--color-white` pasa a ser el vidrio elevado, así `bg-white/45` y similares se adaptan solos. Para blanco real (texto sobre fotos, mockups, badges de peligro) usar **`snow`**.
- Texto sobre `bg-apricot` brillante: `text-apricot-fg`, que es fijo.
- `.keep-night` conserva la tinta oscura en los dos modos: pantalla de llamados, foto del login, visor de imágenes, banners con foto.
- Un subárbol con `.dark`, como el footer del landing, toma los tokens oscuros aunque la página esté en claro.
- Para valores puntuales, usar `light-dark(claro, oscuro)`.

## 4. Tipografía

- **Única familia: *Urbanist Variable*** (`@fontsource-variable/urbanist`), geométrica y limpia.
- **Display** (h1/h2, nombres de mascota, números grandes): peso **500**, `letter-spacing: -0.03em`, `line-height ≈ 1.02`, `text-wrap: balance`. h3: 600 / -0.015em.
- **Números grandes** (`display-num`): peso **400**, `-0.035em`, tabulares. La parte secundaria (centavos, unidad, "de 12") en `ink-3`.
- **UI**: base 15px / 1.5, pesos 400–600 (500 para botones, etiquetas y navegación). Urbanist tiene x-height chica: nunca menos de 12px.
- Escala: título de página 40–52px · nombre de mascota en ficha 48–64px · título de panel 20–22px · cuerpo 15px · secundario 13–14px · eyebrow 11–12px en mayúsculas `tracking-[0.1em]` (con moderación).
- **Saludo/encabezado en dos tonos**: primera parte `ink`, segunda `ink-3` ("Hoy · **martes 6 de diciembre**").
- `.tnum` en datos numéricos. Fechas `dd/MM/yyyy`; relativas como apoyo; minúsculas salvo inicio (`first-letter:uppercase`, nunca `capitalize`).

## 5. Forma, espacio y elevación

- **Radios**: paneles 24px (`rounded-card`) · paneles grandes/hero 28–32px · controles 12px (`rounded-control`: inputs, tiles, ítems de menú) · **botones, chips, navegación, buscador y segmented: píldora** (`rounded-full`) · botones de ícono: círculo.
- **Vidrio** (utilidades en `globals.css`):
  - `.glass` — panel: `surface` + borde `edge` + brillo interior superior sutil. Sin sombra.
  - `.glass-strong` — lo que flota sobre contenido (sidebar, topbar, diálogos, menús, barras fijas): más opaco + `backdrop-blur-xl saturate`.
  - `.glass-accent` — tarjeta de acento ("Siguiente turno", destacados): degradé de `brand` suave con grano fino.
  - `.pill-white` — botón/círculo blanco con canto (`field` + `edge`).
- **Elevación**: sin sombras en reposo. `shadow-pop` (difusa, azulada, corta) solo para lo que flota.
- **Espaciado**: huecos entre paneles 12–16px; padding de panel 20–24px; dentro de un panel 12–20px.
- **Layout panel**: **sidebar de vidrio anclada al borde** (260px, alto de pantalla, nunca scrollea: los ítems se achican con `clamp` en pantallas bajas) con logo de la clínica y navegación en píldoras (activa = tinta); **topbar** con fecha en dos tonos, buscador píldora, botón **"+ Nuevo"** de tinta y la **cuenta** como ícono de persona (menú con tema, configuración y cerrar sesión). Contenido max ~1240px.

## 6. Imágenes e ilustración

- `public/images/pets/` — fotos de los pacientes demo (Unsplash, licencia libre), recortadas cuadradas, webp ~600px. `Pet.photoUrl` apunta acá.
- `public/images/scenes/` — fotos de ambiente (consultorio, dueño con mascota) para landing, login y portal.
- `public/images/illustrations/` — ilustraciones de un solo estilo para estados vacíos, onboarding y éxito.
- `public/images/screens/` — capturas del panel para el landing (se regeneran con `scripts/product-shots.mjs`; la receta está al principio del script).
- `public/images/CREDITS.md` — fuente y licencia de cada asset.
- `PetPhoto`: foto con `object-cover`, fondo de tono de especie mientras carga, `alt` = nombre, `next/image`. Radio del sistema; en vidrio, con canto blanco.

## 7. Datos y gráficos

- **Barras en franja**: barras verticales finas con radio completo; la serie principal en `ink`, comparativas en `brand-300`, alertas en `danger` (brasa).
- Tooltips: píldora de tinta (`night`) con texto blanco.
- Ejes y grillas en `line`; nada de cajas alrededor de los gráficos más allá del panel.

## 8. Movimiento

`--ease-out` para casi todo, salidas más rápidas que entradas, press `scale(.97)`, hover solo con puntero fino, un gesto de entrada por pantalla (`.rise`), toasts en toda acción, respeto a `prefers-reduced-motion`. Pasos de flujos guiados: desplazamiento corto + fundido (220ms). El vidrio no anima su blur.

## 9. Componentes (`src/components/ui/`)

| Componente | Notas v3 |
|---|---|
| `Button` | Píldoras. Cada variante comunica una intención: `primary`/`night` = tinta, la acción principal (una por vista) · `secondary` = blanco con canto, neutra · `soft` = marca (portal, dueño) · `whatsapp` = verde · `money` = manteca (cobros) · `schedule` = índigo (agenda/turnos) · `dangerSoft` = brasa suave (eliminar) · `danger` = brasa llena (confirmar borrado) · `ghost`. Las de color tienen canto del mismo tono (`tone-edge`). Hover con mouse: sube 1px y el ícono crece apenas; al apretar se hunde (`scale .97`). `icon` = círculo. |
| `Badge` / `Chip` | píldoras planas; `Chip` seleccionado = tinta, sin seleccionar = blanco translúcido |
| `Segmented` | pista `sunken` en píldora, opción activa = píldora blanca con canto |
| `Card` | panel `.glass` (objetos y secciones) |
| `Section` | encabezado + contenido; dentro de un panel o suelta sobre el fondo claro |
| `PageHeader` | título grande liviano en dos tonos opcional (`title` + `titleMuted`) |
| `PetPhoto` / `SpeciesPicker` / `Stepper` / `EmptyState` / `Skeleton` | ver §6 y v2 |
| `Dialog` / `Sheet` / `Dropdown` | `.glass-strong` con radio 24–28px (diálogo) y 18px (menú) |
| `Field` / `Input` / `Select` / `Textarea` / `SearchSelect` / `SearchInput` | fondo `field`, borde `line-strong`, radio 12px (buscador en píldora), foco anillo de marca |

## 10. Patrones y flujos

- **Botón global "+ Nuevo"** en la topbar (y atajo `N`): Mascota · Dueño · Turno · Venta · Internación · Guardería · Cobro · Egreso · Registrar evento.
- **Alta de mascota guiada** (Sheet ancho, 3 pasos): dueño → mascota → salud. Resumen final → "Crear ficha" → ficha nueva con toast.
- **Urgencia de recordatorios**: Vencido (brasa, "Vencido hace N días") · Esta semana (warn) · Programado (neutral). Avisado = info.
- **Estados de turno**: Agendado = marca, Confirmado = ok, Atendido = info, No vino = warn, Cancelado = danger. Ícono + texto. Fuente: `src/components/agenda/status.ts`.
- **Inicio**: saludo grande en dos tonos + resumen y acciones rápidas → grilla de paneles: "Siguiente turno" (`.glass-accent`), "Agenda de hoy", "Para avisar", indicadores, "Atendidos hace poco".
- **Fichas de mascota**: cabecera en panel con foto grande, nombre display, chips y acciones; contenido en dos columnas de paneles.
- **Listas**: mascotas en grilla de tarjetas de vidrio con foto; tablas dentro de un panel, filas con filete `line` y hover `sunken`.
- **Formularios**: una columna, defaults inteligentes, validación por campo, guardar con Enter, confirmar antes de perder lo escrito.
- **Textos**: español rioplatense, voseo, frases cortas y humanas; sin jerga en el portal.

## 11. Portal del dueño

Mobile-first. Mismo lenguaje (acero + vidrio + tinta) con más foto: **la foto de la mascota es la cabecera** (grande, en un panel), nombre display, chips. Inicio: saludo en dos tonos + tarjetas de vidrio con foto de cada mascota y su estado en una frase. Marca de la clínica arriba; barra fija de contacto (WhatsApp/llamar) en `.glass-strong`.

## 12. Landing

Hero sobre el degradé acero con titular enorme y liviano (Urbanist 400–500), CTA de tinta + CTA blanco; capturas del producto en marcos de vidrio; módulos en tiles de vidrio; footer negro a todo el ancho (subárbol `.dark`) con columnas de producto, demo y contacto.

Estructura en siete bloques: hero (prueba gratis de 1 mes + demo, beneficios y una captura) → producto (los 4 pasos en una tira + pestañas por área, con el portal de los dueños como un área más) → para cada veterinaria (4 tarjetas por tipo de operación con su plan sugerido) → para empezar (3 tarjetas + migración) → planes (sección negra, con la comparación completa por área en un desplegable, `plan-compare.tsx`) → preguntas → prueba final. Cada idea se cuenta una sola vez; el detalle exhaustivo vive en la comparación de planes, no en secciones nuevas.

En el celular se aliviana: sin la captura del hero; los planes y las tarjetas por tipo de veterinaria son carruseles con scroll-snap y puntos (`bits/carousel.tsx`, hasta `lg`); las áreas son desplegables de solo texto; las preguntas frecuentes van en un único desplegable con cada respuesta a la vista.

**Vista previa del link e ícono:** la imagen que muestran WhatsApp y las redes (`public/images/brand/vista-previa.jpg`) y los íconos de pestaña se generan con `node scripts/brand-images.mjs`. La vista previa va solo en la landing y el login (`src/lib/link-preview.ts`), nunca en el portal de los dueños, que lleva la marca de la clínica.

## 13. Verificación visual (obligatoria)

- `npm run shots -- <ruta> [<ruta>…]` (desktop 1440 + mobile 375; `--first-pet`, `--owner`, `--no-login`). Requiere el dev server en :3000.
- Mirar las capturas, corregir, repetir: jerarquía, alineación, desbordes, textos cortados, estados vacíos, contraste sobre vidrio y acero, **que se vea cristalino y no "plasticoso"** (¿canto blanco presente? ¿sombras de más? ¿texto gris sobre acero?).
- Antes de cerrar: `web-design-guidelines` sobre los archivos tocados + `npm run e2e`.

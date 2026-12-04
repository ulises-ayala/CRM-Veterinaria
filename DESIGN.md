# DESIGN.md — Huella (v2 · "Consultorio editorial")

Sistema de diseño de Huella. **Es la fuente de verdad visual**: toda pantalla nueva usa estos tokens y componentes. Si algo no está acá, primero se agrega acá (y en `src/app/globals.css`), después se usa.

> **v2 reemplaza a v1.** La v1 se sentía "plasticosa": todo blanco + celeste pastel, cada sección en una card blanca con borde + sombra + radio grande, todo redondeado igual, cero imágenes. La v2 va hacia algo **táctil, editorial y con fotos reales**.

---

## 1. Producto y personalidad

- **Qué es**: gestión de pacientes, vacunas y avisos para veterinarias de barrio. Se vende a varias clínicas; cada una pone su nombre, logo y color.
- **Quién lo usa**:
  - *Panel*: recepción y veterinarios, en el mostrador, entre consulta y consulta. Apurados, interrumpidos, a veces en tablet. → Escaneable, acciones a un clic, **flujos guiados que no hacen pensar**.
  - *Portal*: dueños de mascotas, desde el celular, de vez en cuando. → Cálido, emotivo (es SU mascota), simple, cero jerga.
- **Personalidad**: cálida · moderna · confiable · con oficio. Como una veterinaria de barrio que se renovó: madera clara, fotos de los pacientes en la pared, buena tipografía.
- **Anti-referencias**: admin de plantilla (gris + azul + tablas), "SaaS genérico" (cards blancas flotando con sombras suaves, gradientes, glassmorphism), app infantil (patitas y colores chillones por todos lados), software hospitalario frío.

## 2. Principios v2 (lo que cambia)

1. **Fotos reales de los pacientes.** La mascota es la protagonista: su foto aparece en listas, fichas, agenda, portal. Fallback con tono de especie + ícono solo si no hay foto.
2. **Menos cajas.** No todo va en una card. Las secciones se separan con espacio, títulos y filetes (1px `line`). Las cards se reservan para **objetos** (una mascota, un turno, un dueño), no para "secciones".
3. **Contraste con un ancla oscura.** Un color noche (`night`) da peso y estructura: sidebar del panel, encabezados destacados, bloques de cierre. El celeste de marca brilla sobre la noche en vez de lavarse sobre blanco.
4. **Sombras casi nulas.** Elevación solo para lo que flota (diálogos, popovers, menús, barra fija del portal). El resto es plano, con bordes finos y cambios de tono.
5. **Formas con criterio.** Radios chicos y consistentes; píldoras solo para chips/badges. Nada de "todo redondeado a 2rem".
6. **Textura.** Papel cálido con un grano muy sutil (ruido SVG ~3%) en el fondo: quita el look de plástico.
7. **Tipografía con carácter.** Display grotesca moderna, grande y apretada; números grandes como elemento gráfico.

## 3. Color

| Token | Valor de referencia | Uso |
|---|---|---|
| `paper` | `oklch(0.968 0.010 78)` (hueso cálido) | Fondo de la app, con grano |
| `surface` | `oklch(0.988 0.006 78)` | Cards de objetos, inputs, diálogos |
| `sunken` | `oklch(0.94 0.012 76)` | Zonas hundidas, filas hover, chips neutros, tabs inactivas |
| `line` / `line-strong` | `oklch(0.89 0.014 75)` / `oklch(0.82 0.016 72)` | Filetes / bordes de controles |
| `ink` / `ink-2` / `ink-3` | `oklch(0.21 0.03 250)` / `oklch(0.40 0.025 250)` / `oklch(0.50 0.02 250)` | Texto. Tinta noche-azulada. |
| `night` / `night-2` / `night-fg` / `night-fg-2` | `oklch(0.24 0.035 250)` / `oklch(0.30 0.035 250)` / `oklch(0.97 0.01 78)` / `oklch(0.78 0.02 250)` | **Ancla oscura**: sidebar, bloques destacados, hero del login/landing |
| `brand` + escala | desde `clinic.primaryColor` (San Roque `#4aa8e8`) | Acento: CTA primario, ítem activo, foco, gráficos, selección. `brand-fg` por luminancia (`readableOn`). Texto de marca sobre claro: `brand-700/800`. Sobre `night`: `brand` puro. |
| `apricot` | `oklch(0.80 0.11 62)` + `apricot-soft` `oklch(0.93 0.045 70)` + `apricot-ink` `oklch(0.45 0.09 55)` | **Acento cálido secundario** (no semántico): destacados editoriales, ilustraciones, "Siguiente turno", highlights del landing. Con moderación. |
| `danger` / `warn` / `ok` / `info` (+`-ink`, `-soft`) | como v1 | Estados semánticos. Siempre con texto o ícono. `info` índigo. |

**Tonos de especie (v2, más ricos, menos pastel)** — se usan como fondo detrás de la foto y como fallback:
perro ámbar `oklch(0.86 0.08 70)`, gato rosa terracota `oklch(0.85 0.07 30)`, ave turquesa `oklch(0.86 0.07 190)`, conejo malva `oklch(0.85 0.06 330)`, roedor trigo `oklch(0.88 0.08 95)`, reptil salvia `oklch(0.85 0.07 150)`, otro `sunken`. Cada uno con su `-ink` (L≈0.38) para íconos/texto encima. Definidos en `src/components/ui/avatar.tsx`.

Reglas:
- Nunca hardcodear el hex de marca; probar con verde, violeta y naranja (Configuración tiene presets).
- La marca nunca como fondo de página entera. `night` sí puede ocupar bloques grandes.
- Contraste mínimo AA en todo texto.

## 4. Tipografía

- **Display**: *Plus Jakarta Sans Variable* (`@fontsource-variable/plus-jakarta-sans`), peso 700, `letter-spacing: -0.035em` (h3: 650 / -0.02em), `line-height: ~1.05`, `text-wrap: balance`. Para h1/h2, títulos de sección, nombres de mascota y números grandes (`display-num`, tabular).
- **UI**: la misma *Plus Jakarta Sans*, base 15px / 1.5, pesos 400–600. Una sola familia en toda la app.
- Escala: título de página 36–48px · nombre de mascota en ficha 48–64px · sección 20–24px · cuerpo 15px · secundario 13–14px · etiqueta en mayúsculas 11–12px con `tracking-[0.08em]` (eyebrow, con moderación).
- `.tnum` en datos numéricos. Fechas `dd/MM/yyyy`; relativas como apoyo; minúsculas salvo inicio (`first-letter:uppercase`, nunca `capitalize`).

## 5. Forma, espacio y elevación

- Radios: controles 8px (`rounded-control`) · cards 14px (`rounded-card`) · fotos/avatares de mascota 12px (cuadrado redondeado) o 18–24px en tamaños grandes · píldoras solo chips/badges/segmented.
- Elevación: `shadow-none` por defecto. `shadow-pop` (una sola, nítida y corta) para popovers/menús/diálogos/barra fija. Nada de sombras en cards en reposo; hover de card = borde `line-strong` + leve desplazamiento o cambio de tono.
- Espaciado: secciones separadas 32–48px; dentro de un bloque 16–24px. Títulos de sección con filete inferior o eyebrow, no con caja.
- Layout panel: **sidebar `night`** fija 248px (logo de la clínica, navegación con ítem activo en `brand`, usuario abajo), topbar liviana sobre `paper` con buscador y botón **"+ Nuevo"**. Contenido max ~1240px.

## 6. Imágenes e ilustración

- `public/images/pets/` — fotos de los pacientes demo (Unsplash, licencia libre), recortadas cuadradas, webp ~600px. `Pet.photoUrl` apunta acá.
- `public/images/scenes/` — fotos de ambiente (consultorio, dueño con mascota) para landing, login y portal.
- `public/images/illustrations/` — ilustraciones de un solo estilo (línea + manchas de color plano) para estados vacíos, onboarding del alta y éxito. Recoloreadas a `ink` + `brand`/`apricot`.
- `public/images/CREDITS.md` — fuente y licencia de cada asset.
- Componente `PetPhoto` (o `SpeciesAvatar` extendido): foto con `object-cover`, fondo de tono de especie mientras carga, `alt` = nombre. Usar `next/image`.
- Fotos con tratamiento consistente: sin bordes blancos, radio del sistema, nunca estiradas.

## 7. Movimiento

Igual que v1: `--ease-out` para casi todo, salidas más rápidas que entradas, press `scale(.97)`, hover solo con puntero fino, un gesto de entrada por pantalla (`.rise`), toasts en toda acción, respeto a `prefers-reduced-motion`. Nuevo: transición entre pasos del alta guiada (desplazamiento horizontal corto + fundido, 220ms).

## 8. Componentes (`src/components/ui/`)

| Componente | Notas v2 |
|---|---|
| `Button` | `primary` (marca, una por vista), `secondary` (borde `line-strong`, fondo `surface`), `ghost`, `soft`, `danger`, **`night`** (fondo noche, para CTAs sobre claro que no deban ser marca) |
| `Badge` / `Chip` | píldoras planas sin borde; `Chip` seleccionable para filtros |
| `Segmented` | control segmentado (sexo, vista Día/Semana, tabs) |
| `SpeciesPicker` | tiles grandes con foto/ilustración por especie, seleccionables con teclado |
| `Stepper` | pasos del alta guiada con progreso |
| `Card` | **solo para objetos**; plana con borde `line` |
| `Section` | bloque sin caja: eyebrow/título + filete + contenido |
| `PetPhoto` | ver §6 |
| `EmptyState` | ilustración + frase humana + CTA |
| `Dialog` / `Sheet` | centrado para formularios cortos; `Sheet` lateral ancho (≥560px) para flujos |
| `Field` / `Input` / `Select` / `Textarea` / `SearchSelect` / `Dropdown` / `Skeleton` / `PageHeader` / `ConfirmDialog` / `CommandPalette` | como v1, con radios y bordes v2 |

## 9. Patrones y flujos

- **Botón global "+ Nuevo"** en la topbar (y atajo `N`): Mascota · Dueño · Turno · Registrar evento.
- **Alta de mascota guiada** (Sheet ancho, 3 pasos, se puede volver atrás, todo con teclado):
  1. **¿De quién es?** Buscar dueño existente (nombre, DNI, teléfono) o "Es un dueño nuevo" → mínimo nombre, apellido, teléfono (email opcional, con explicación de que sirve para el portal).
  2. **La mascota.** `SpeciesPicker` → nombre → sexo (segmented) → nacimiento: fecha exacta **o** edad aproximada ("3 años, 2 meses") → raza con sugerencias según especie → peso opcional → castrado sí/no.
  3. **Salud.** Del plan sanitario de la clínica (filtrado por especie): "¿Qué tiene aplicado?" — checklist con fecha de la última aplicación (default hoy). Al guardar se crean los eventos y, por la regla de negocio, sus recordatorios. Opción "Lo cargo después".
  - Resumen final → "Crear ficha" → navega a la ficha nueva con toast ("Luna ya tiene ficha. Próxima: Antirrábica el 03/12/2027").
- **Alta de dueño** también con opción de agregar su primera mascota en el mismo flujo.
- **Urgencia de recordatorios**: Vencido (danger, "Vencido hace N días") · Esta semana (warn, "En N días") · Programado (neutral). Avisado = info.
- **Estados de turno**: Agendado = marca, Confirmado = ok, Atendido = info, No vino = warn, Cancelado = danger. Ícono + texto. Fuente: `src/components/agenda/status.ts`.
- **Inicio**: encabezado compacto (fecha, saludo, resumen + acciones rápidas) → dos **cards** que agrupan "Agenda de hoy" (siguiente turno + línea de tiempo) y "Para avisar" (vencidos / esta semana, con WhatsApp) → franja "Atendidos hace poco".
- **Fichas de mascota (panel)**: cabecera con foto grande sobre tono de especie, nombre display, chips; acciones principales visibles (Registrar evento, Nuevo turno, Avisar). Contenido en dos columnas: línea de tiempo / lateral con recordatorios, peso, dueños, turnos.
- **Listas**: mascotas en grilla de tarjetas con foto; dueños en lista con avatares de sus mascotas apilados.
- **Formularios**: una columna, defaults inteligentes (hoy, profesional = usuario actual), validación por campo, guardar con Enter, nunca perder lo escrito al cerrar sin querer (confirmar).
- **Textos**: español rioplatense, voseo, frases cortas y humanas; sin jerga en el portal.

## 10. Portal del dueño

Mobile-first. Emotivo: **la foto de la mascota es la cabecera** (grande, sobre el tono de especie), nombre display encima/abajo, chips. Pestañas "Historia clínica" / "Próximas citas". Inicio del portal: saludo + tarjetas grandes con foto de cada mascota y su estado en una frase. Marca de la clínica arriba; barra fija de contacto (WhatsApp/llamar) con `shadow-pop`.

## 11. Verificación visual (obligatoria)

- `npm run shots -- <ruta> [<ruta>…]` (desktop 1440 + mobile 375; `--first-pet`, `--owner`, `--no-login`). Requiere el dev server en :3000.
- Mirar las capturas, corregir, repetir: jerarquía, alineación, desbordes, textos cortados, estados vacíos, contraste, **que no se vea "plasticoso"** (¿hay cajas que sobran? ¿sombras innecesarias? ¿falta foto?).
- Antes de cerrar: `web-design-guidelines` sobre los archivos tocados + `npm run e2e`.

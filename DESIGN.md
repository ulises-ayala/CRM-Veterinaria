# DESIGN.md — Huella

Sistema de diseño de Huella. **Es la fuente de verdad visual**: toda pantalla nueva usa estos tokens y componentes. Si algo no está acá, primero se agrega acá (y en `src/app/globals.css`), después se usa.

---

## 1. Producto y personalidad

- **Qué es**: gestión de pacientes, vacunas y avisos para veterinarias de barrio. Se vende a varias clínicas; cada una pone su nombre, logo y color.
- **Quién lo usa**:
  - *Panel*: recepción y veterinarios, en el mostrador, entre consulta y consulta. Apurados, interrumpidos, a veces en tablet. → Escaneable, acciones a un clic, nada escondido.
  - *Portal*: dueños de mascotas, desde el celular, de vez en cuando. → Cálido, simple, cero jerga.
- **Personalidad**: cálida · clínica · confiable · tranquila. Como una buena veterinaria de barrio: prolija pero no fría, cercana pero no infantil.
- **Anti-referencias** (lo que NO somos): admin de plantilla (gris + azul + tablas densas), software médico hospitalario frío, app infantil con patitas y colores saturados por todos lados, dashboard "SaaS" con gradientes violetas.

## 2. Color

Neutros "porcelana" (blanco apenas azulado + tinta azul noche) y **un solo color de marca**, que viene de `clinic.primaryColor`.

**Marca de San Roque: azul cielo `#4aa8e8`** (celeste luminoso, clínico y amable; no marino ni corporativo). Es lo bastante claro como para que el texto blanco NO llegue a AA (2,6:1), así que `brand-fg` es la tinta azul noche `#0f2230` (6,2:1 sobre el botón). `readableOn()` en `src/lib/format.ts` elige siempre el texto de mayor contraste (blanco vs tinta), por lo que sigue valiendo para cualquier color que elija otra clínica. Como el celeste solo no alcanza 3:1 sobre blanco, nunca se usa como texto ni como foco: los textos de marca van en `brand-700`/`brand-800` (5,8:1 y 10,5:1) y el anillo de foco global usa `brand-700`.

| Token | Uso |
|---|---|
| `paper` | Fondo de la app (`oklch(.98 .005 235)`) |
| `surface` | Cards, diálogos, inputs |
| `sunken` | Zonas hundidas, hover de filas, chips neutros |
| `line` / `line-strong` | Bordes y divisores / bordes de controles |
| `ink` / `ink-2` / `ink-3` | Texto principal / secundario / terciario (metadatos). Tinta con matiz azul (hue 255) para armonizar con la marca. `ink-3` nunca para texto < 12px. |
| `brand` + `brand-50…800` | Acento. Escala derivada con `color-mix(in oklch)` desde `--brand`. `brand-fg` se calcula por luminancia. |
| `danger` / `warn` / `ok` / `info` (+ `-ink`, `-soft`) | Estados semánticos. Vencido = danger, por vencer = warn, al día/confirmado = ok, avisado/atendido = info. **`info` es índigo (hue 290), no azul**, para no confundirse con la marca celeste. Warn queda ámbar cálido: es el complemento natural del celeste y le da calidez a la paleta. |

Reglas:
- La marca es **acento, no fondo**: botón primario, ítem activo de navegación, foco, gráficos, detalles. Nunca fondos de página enteros en color de marca (excepto el panel lateral del login/landing).
- Nunca hardcodear un hex de marca. Siempre `bg-brand`, `text-brand-700`, etc. El sistema tiene que verse bien con **cualquier** color que elija la clínica (probar con verde, azul, violeta, naranja).
- Colores semánticos siempre acompañados de texto o ícono (no solo color).
- Especies tienen tono propio de avatar (perro ámbar, gato rosado, ave turquesa —no celeste, para no chocar con la marca—, conejo malva, roedor amarillo, reptil verde) definido en `src/components/ui/avatar.tsx`.
- Contraste mínimo WCAG AA en todo texto.

## 3. Tipografía

- **Display**: *Fraunces Variable* (serif cálida, `SOFT 60`) → h1–h3, nombres de mascotas, números grandes de KPIs. `letter-spacing: -0.015em`, `text-wrap: balance`.
- **UI**: *Figtree Variable* → todo lo demás. Base 15px / 1.5.
- Ambas autoalojadas con `@fontsource-variable` (sin red).
- Datos numéricos (pesos, fechas, contadores) con `.tnum` (cifras tabulares).
- Escala de referencia: título de página 32–40px display · sección 19–22px display · cuerpo 15px · secundario 13–14px · metadatos 12px.
- Fechas: `dd/MM/yyyy` en datos; relativas ("hace 3 días", "en 2 días") como apoyo. Nombres de días/meses en minúscula salvo inicio de frase (`first-letter:uppercase`, nunca `capitalize`).

## 4. Espacio, forma y elevación

- Radios: `rounded-control` (10px) para controles · `rounded-card` (16px) para cards y diálogos · `rounded-full` para chips/badges/avatares redondos.
- Sombras teñidas cálidas: `shadow-xs` (controles), `shadow-sm` (cards), `shadow-md` (popovers, hover elevado), `shadow-lg` (diálogos).
- Espaciado generoso: padding de card 20–24px, separación entre secciones 24–32px. Preferir aire a bordes.
- Layout panel: sidebar fija 256px en desktop, drawer en < lg. Contenido max ~1200px.

## 5. Movimiento

- Curvas: `--ease-out` (cubic-bezier(.23,1,.32,1)) para casi todo; `--ease-drawer` para drawers; nunca `linear` salvo loaders.
- Duraciones: hover/press 120–160ms · diálogos 220ms entrada / 150ms salida · drawers 340/220ms. Salir siempre más rápido que entrar.
- Press: `scale(.97)` en botones. Hover solo con `@media (hover: hover)`.
- Entrada de pantalla: **un solo** gesto escalonado (`.rise` con `--i`), no animar cada elemento.
- Toasts (`sonner`) en toda acción: éxito con el dato clave ("Próxima dosis agendada para el 03/12/2027"), error con qué hacer.
- `prefers-reduced-motion`: sin desplazamientos, solo fundidos instantáneos.

## 6. Componentes (`src/components/ui/`)

| Componente | Variantes / notas |
|---|---|
| `Button` | `primary` (una por vista), `secondary`, `soft` (acción de marca secundaria), `ghost`, `danger` · tamaños `sm`/`md`/`lg`/`icon` · prop `loading` |
| `Badge` | tonos `neutral`, `brand`, `danger`, `warn`, `ok`, `info` · `dot` opcional |
| `Card` | superficie base de secciones |
| `Dialog` | centrado para formularios cortos; `side="right"` (drawer) para altas/ediciones largas |
| `Field` / `Input` / `Select` / `Textarea` | label siempre visible, ayuda debajo, error en `danger-ink` |
| `SearchSelect` | selector con búsqueda (mascotas, dueños) |
| `Dropdown` | menú `⋯` de acciones secundarias |
| `Avatar` | por especie (ícono + tono) o foto |
| `EmptyState` | ícono + frase humana + CTA. Toda lista lo tiene. |
| `Skeleton` | toda carga; con la forma real del contenido |
| `PageHeader` | título display + bajada + acción primaria |
| `ConfirmDialog` / `DeleteButton` | toda acción destructiva confirma |
| `CommandPalette` (`layout/`) | Buscador global ⌘K / Ctrl+K (mascotas y dueños). Sin animación de apertura: es una acción de teclado repetida. Botón visible en la topbar. |
| Agenda (`components/agenda/`) | `WeekGrid` (calendario semanal con bloques por estado y carriles para solapados), `DayList` (lista del día y de la semana en mobile), `AppointmentSheet` (detalle, estado, WhatsApp, registrar evento), `AppointmentFormDialog` (alta/edición con aviso de solapamiento). |

Componentes de dominio en `src/components/<feature>/`. No duplicar primitivas: si hace falta una variante, se agrega al componente base.

## 7. Patrones

- **Urgencia de recordatorios**: Vencido (badge danger + "Vencido hace N días") · Esta semana (warn + "En N días") · Próximo (neutral). Avisado se marca con badge info.
- **Estados de turno** (agenda): Agendado = marca (celeste), Confirmado = ok, Atendido = info (índigo), No vino = warn, Cancelado = danger. Siempre ícono + texto, nunca solo color. `src/components/agenda/status.ts` es la fuente de estos estilos.
- **Inicio**: saludo → franja compacta de 4 números (2×2 en mobile, arriba de todo) → "Agenda de hoy" y "A quién avisar" (vencidos y esta semana por separado, con conteo, "y N más" y "Ver todos (N)"). La fecha vive en la topbar; solo en mobile (<640px) se repite sobre el saludo porque la topbar no la muestra.
- **Fichas de mascota**: los recordatorios separan lo urgente (vencidos + esta semana) de lo programado (más lejos que `reminderLeadDays`).
- **Acción WhatsApp**: botón `secondary` con ícono de chat, texto "Avisar". Deshabilitado con tooltip si no hay teléfono.
- **Fichas**: header con avatar grande + nombre display + chips de datos clave + acción primaria a la derecha; debajo grilla 2 columnas (principal / lateral), 1 columna en mobile con lo urgente primero.
- **Listas**: búsqueda instantánea arriba, filtros como chips, filas clicables enteras con hover `sunken`.
- **Formularios**: una columna, agrupar por sentido, validación en servidor con mensajes por campo, guardar con Enter.
- **Textos**: español rioplatense, voseo, frases cortas y humanas ("No hay turnos para hoy. Buen momento para un mate."), sin jerga técnica en el portal.

## 8. Portal del dueño

Mobile-first (diseñar a 375px primero). Marca de la clínica protagonista (logo + nombre arriba). Una mascota = una card grande con avatar y la próxima vacuna destacada. Lenguaje cálido en segunda persona ("Luna tiene su antirrábica al día"). Botón fijo de contacto (WhatsApp de la clínica).

## 9. Verificación visual (obligatoria)

Ninguna pantalla se da por terminada sin capturas:
- `npm run shots -- <ruta> [<ruta>…]` → guarda PNG en `screenshots/` en **desktop (1440×900)** y **mobile (375×812)**, logueado como admin. Requiere el dev server corriendo (`npm run dev`).
- Mirar las capturas, corregir, repetir. Revisar: jerarquía, alineación, desbordes, textos cortados, estados vacíos, contraste.
- Antes de cerrar una fase: pasada de `web-design-guidelines` sobre los archivos tocados.

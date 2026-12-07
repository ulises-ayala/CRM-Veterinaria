# CLAUDE.md — Huella (gestión veterinaria)

Leé **PLAN.md** antes de cualquier tarea: tiene el modelo de datos, las reglas de negocio y las fases.

## Contexto
- SaaS multi-clínica. Demo para **Veterinaria San Roque**, pero nada específico de la clínica va hardcodeado: sale de la tabla `Clinic`.
- Entorno: Windows, Node 24. Usar `npm`.

## Convenciones
- TypeScript estricto. Código (variables, funciones, archivos, modelos Prisma) en **inglés**. Textos de UI en **español rioplatense** (vos: "Registrá", "Buscá").
- Estructura:
  - `src/app/` rutas (App Router). `(panel)` para staff, `c/[slug]/portal` para dueños.
  - `src/components/ui/` primitivas de diseño; `src/components/<feature>/` componentes de dominio.
  - `src/server/` lógica de servidor: `db.ts` (Prisma client), `auth/`, `services/` (reglas de negocio), `notifications/`.
  - `src/lib/` utilidades puras (fechas, formato, edad, urgencia de recordatorios).
- Mutaciones con **Server Actions** validadas con `zod`. La lógica de negocio va en `src/server/services/`, no en componentes ni en las actions.
- **Multi-tenant**: toda query del panel filtra por el `clinicId` de la sesión (`requireStaff()`). Nunca aceptar `clinicId` desde el cliente. En el portal, verificar el vínculo `PetOwner` en cada acceso.
- Prisma sobre PostgreSQL (Neon en producción; Postgres embebido local en el puerto 5433, `npm run db:start`). Sin enums de Prisma: usar strings + constantes/union types en `src/lib/constants.ts`.
- Fechas: guardar en UTC, mostrar con `date-fns` locale `es`, formato `dd/MM/yyyy`.
- Tests con `vitest` para `src/server/services/` y `src/lib/`.

## Diseño
**DESIGN.md es la fuente de verdad visual** (tokens, componentes, patrones). Leelo antes de tocar UI.

Cada skill de diseño tiene un papel; no mezclar criterios contradictorios — ante conflicto manda DESIGN.md:

| Skill | Cuándo |
|---|---|
| `design-taste-frontend:design-taste-frontend` | Dirección de arte: landing, portal del dueño, pantallas de primera impresión. |
| `impeccable:impeccable` | Sistema de diseño, jerarquía, layout, estados vacíos; auditoría al cerrar cada fase. |
| `emil-design-eng:emil-design-eng` | Interacciones: hover/press, transiciones, diálogos, toasts, drag. |
| `web-design-guidelines` (proyecto) | Checklist final de accesibilidad/forms/foco sobre los archivos tocados. |

- El color de marca viene de `clinic.primaryColor` como CSS variable; no hardcodear colores de marca.
- Toda pantalla tiene estado vacío, de carga (skeleton) y de error. Toda acción da feedback (toast).
- **Verificación visual obligatoria**: con el dev server corriendo, `npm run shots -- /panel /panel/mascotas …` genera capturas desktop + mobile en `screenshots/`. Mirarlas (Read del PNG) y corregir antes de dar algo por terminado.
- Tests E2E de flujos clave con Playwright en `e2e/` (`npm run e2e`). Levantan su **propio build de producción** en el puerto 3100 con `NEXT_DIST_DIR=.next-e2e`, así que no tocan el dev server (puerto 3000, carpeta `.next`, Turbopack).
- Nunca correr `next build` sobre `.next` mientras el dev server está arriba: en este Windows corrompe la carpeta (errores `UNKNOWN -4094` y 500 en todo). Para verificar el build usá `npm run e2e` o `NEXT_DIST_DIR=.next-e2e npx next build`.

## Git
- **Nunca** agregar `Co-Authored-By: Claude` ni ninguna otra atribución a Claude/IA en commits, PRs o mensajes. Los commits van solo a nombre del usuario.
- Commitear solo cuando el usuario lo pide.

## Comandos
- `npm run dev` · `npm run build` · `npm run lint` · `npm test`
- `npm run db:migrate` · `npm run db:seed` · `npm run db:reset` (migrar + seed desde cero) · `npm run db:start` / `db:stop` (Postgres local)
- Búsquedas de texto con `mode: "insensitive"` (Postgres distingue mayúsculas).

## Credenciales demo
- Panel: `admin@sanroque.vet` / `demo1234`
- Portal: `/c/san-roque/portal` con `dueno@demo.vet` (en `DEMO_MODE` el link mágico se muestra en pantalla)

# Huella

Sistema de gestión para veterinarias: fichas de mascotas y dueños, vacunas con **recordatorios automáticos**, agenda de turnos, avisos por WhatsApp y un **portal para dueños** (solo lectura, sin contraseña). Es multi-clínica: nombre, logo, color y plan sanitario de cada clínica viven en la base de datos.

Stack: Next.js 15 (App Router) · TypeScript · Prisma + PostgreSQL · Tailwind CSS v4 · zod · jose + bcryptjs · Vitest · Playwright.

## Correr la demo

Requisitos: Node 22 o más nuevo y npm.

```bash
npm install
cp .env.example .env     # en Windows: copy .env.example .env  (y poné un SESSION_SECRET largo)
npm run db:reset         # levanta un Postgres local (sin Docker, en .pgdata/), migra y carga la clínica de ejemplo
npm run dev              # http://localhost:3000 (arranca el Postgres local si hace falta)
```

`DEMO_MODE=true` (en `.env`) muestra credenciales en la landing y el login, y enseña en pantalla el enlace mágico del portal en lugar de depender de un email real.

### Credenciales de la demo

| Para | Dónde | Datos |
|---|---|---|
| Panel (administración) | `/login` | `admin@sanroque.vet` / `demo1234` |
| Panel (veterinario / recepción) | `/login` | `vet@sanroque.vet` o `recepcion@sanroque.vet` / `demo1234` |
| Portal del dueño | `/c/san-roque/portal` | email `dueno@demo.vet` (el enlace aparece en pantalla) |

La **Configuración** (`/panel/configuracion`) es solo para administración: datos y marca de la clínica (con vista previa en vivo), plan sanitario y equipo.

## Tests, capturas y E2E

```bash
npx tsc --noEmit         # tipos
npm run lint
npm test                 # vitest: reglas de negocio, tokens del portal, control de acceso, ajustes
npm run e2e              # Playwright (desktop; el portal también en mobile). Usa el dev server si ya está corriendo
npm run shots -- /panel /panel/mascotas                  # capturas desktop + mobile en screenshots/ (logueado como admin)
npm run shots -- /c/san-roque/portal --no-login          # pantallas públicas
npm run shots -- /c/san-roque/portal --owner --first-pet # portal logueado como dueño demo
```

Los tests de servicios usan una base aparte (`huella_test` en el Postgres local, o `TEST_DATABASE_URL`), que Vitest recrea en cada corrida. Los E2E leen y usan la base de desarrollo, así que corré antes `npm run db:reset`.
En Git Bash de Windows, anteponé `MSYS_NO_PATHCONV=1` a `npm run shots` para que las rutas con `/` no se conviertan en rutas de disco.

## Producción (Vercel)

Paso a paso en [DEPLOY.md](DEPLOY.md): Neon Postgres + Vercel Blob, variables de entorno y reinicio diario de la demo.

## Estructura

```
src/
  app/
    page.tsx                  landing
    login/                    ingreso del staff
    (panel)/panel/…           panel de la clínica (requiere sesión de staff)
    c/[slug]/portal/…         portal del dueño (link mágico)
  components/
    ui/                       primitivas de diseño (ver DESIGN.md)
    layout/ pets/ events/ …   componentes por dominio
    portal/  settings/        portal del dueño y configuración
  server/
    db.ts                     cliente Prisma
    auth/                     sesiones (staff y dueño, cookies separadas), permisos
    services/                 reglas de negocio (con tests)
    actions/                  Server Actions (validan con zod, llaman a services)
    notifications/            canales de aviso (email por consola en demo)
  lib/                        utilidades puras: fechas, edad, urgencia, formato
prisma/                       schema, migraciones, seed
e2e/                          tests de Playwright
scripts/shots.mjs             capturas para verificación visual
```

Documentos de referencia: `PLAN.md` (modelo de datos y reglas), `DESIGN.md` (sistema visual), `CLAUDE.md` (convenciones).

## Seguridad en breve

- Toda consulta del panel filtra por el `clinicId` de la sesión; nunca se acepta uno del cliente.
- Roles: ADMIN (todo + configuración), VET (todo menos configuración), RECEPTION (sin borrar ni configurar). Se verifica siempre en el servidor.
- Portal: el link mágico es de un solo uso, vale 30 minutos y se guarda solo como hash. Cada página verifica que la mascota esté vinculada al dueño (`PetOwner`) y que ambos pertenezcan a la clínica del slug. Si el email no existe, la respuesta es idéntica (no revela qué emails están registrados).

## Agregar otra clínica

No hay alta self-service todavía; se hace por base de datos:

1. Crear la clínica con un `slug` único (será su URL del portal: `/c/<slug>/portal`), nombre, teléfono, color y logo. Por ejemplo con `npx prisma studio` o un script como `prisma/seed.ts`:

   ```ts
   const clinic = await db.clinic.create({
     data: { name: "Vet del Parque", slug: "vet-del-parque", primaryColor: "#3d9a5f", phone: "+54 9 11 5555-1234" },
   });
   await db.staffUser.create({
     data: { clinicId: clinic.id, name: "Admin", email: "admin@vetdelparque.com", role: "ADMIN", passwordHash: await bcrypt.hash("una-clave-segura", 10) },
   });
   ```

2. Entrar al panel con ese usuario y completar desde **Configuración**: marca, plan sanitario (tipos de evento y cada cuántos días se repiten) y el resto del equipo.
3. Cargar dueños (con email, para que puedan entrar al portal) y mascotas.

El email de los dueños es único por clínica, y un mismo email puede existir en clínicas distintas.

## Pasar a producción (pendiente)

Postgres (cambiar `provider` en `schema.prisma`), un `SESSION_SECRET` largo y `DEMO_MODE=false`, un canal de email real en `src/server/notifications/index.ts` (hoy `ConsoleEmailChannel`), y el cron diario `GET /api/cron/notify` con `Authorization: Bearer $CRON_SECRET`.

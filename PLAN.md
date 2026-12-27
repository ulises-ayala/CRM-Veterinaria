# Huella — Sistema de gestión para veterinarias

> Nombre de producto provisorio: **Huella**. Primera clínica (demo): **Veterinaria San Roque**.
> El sistema es **multi-clínica** desde el día 1: todo lo que es "San Roque" vive en la base de datos (nombre, logo, color, plan sanitario), nunca en el código.

---

## 1. Objetivos del MVP

1. Registro de **dueños** y **mascotas** (nombre, especie, raza, sexo, nacimiento, peso con historial). Una mascota puede tener más de un dueño.
2. Registro de **eventos** (vacunas, desparasitaciones, consultas, cirugías…) y **agenda de turnos**.
3. **Recordatorios automáticos**: al registrar una vacuna se genera sola la próxima fecha según el *plan sanitario* de la clínica, y el sistema avisa cuando se acerca.
4. **Portal del dueño** (solo lectura): el dueño entra sin contraseña y ve sus mascotas, historial, próximas vacunas y turnos.
5. Que **se vea muy bien**: es una demo de venta. El panel tiene que transmitir calidad en los primeros 10 segundos.

Fuera de alcance por ahora: facturación, stock, historia clínica detallada, app nativa, WhatsApp vía API oficial.

---

## 2. Stack

| Capa | Elección | Por qué |
|---|---|---|
| Framework | **Next.js 15 (App Router) + TypeScript** | Un solo proyecto para panel, portal y API. Server Actions para formularios. |
| Estilos | **Tailwind CSS v4** | Tokens de diseño como CSS variables (necesario para el color de marca por clínica). |
| UI primitives | Radix UI (o shadcn/ui como base, **muy personalizado**), `lucide-react`, `sonner` (toasts), `vaul` si hace falta drawer | Accesibilidad resuelta, look propio. |
| Animación | CSS transitions + `motion` solo donde aporte | Seguir criterios de las skills de diseño. |
| Base de datos | **Prisma + PostgreSQL** (Neon en Vercel; Postgres embebido en local, sin Docker) | Archivos en Vercel Blob con caché en disco. **No usar enums de Prisma**: strings + constantes TS. |
| Validación | `zod` | En cada Server Action. |
| Auth | Cookie de sesión firmada con `jose` (JWT) + `bcryptjs` | Sin dependencias externas. Dos tipos de sesión: `staff` y `dueno`. |
| Fechas | `date-fns` con locale `es` | Formato argentino (dd/MM/yyyy), zona `America/Argentina/Buenos_Aires`. |

Idioma de la UI: **español rioplatense** ("Registrá", "Tus mascotas"). Código (variables, funciones) en **inglés**; nombres de modelos de dominio en español donde ayude a la claridad está bien, pero ser consistente (ver CLAUDE.md).

---

## 3. Modelo de datos (Prisma)

Todas las tablas de negocio tienen `clinicId` (multi-tenant). Fechas `createdAt/updatedAt` en todas.

```
Clinic            id, name, slug (único), logoUrl?, primaryColor (hex), phone?, email?, address?,
                  timezone, reminderLeadDays (default 7)

StaffUser         id, clinicId, name, email, passwordHash, role ('ADMIN'|'VET'|'RECEPTION')
                  @@unique([clinicId, email])

Owner             id, clinicId, firstName, lastName, dni?, email?, phone?, address?, notes?
                  @@unique([clinicId, email])  (email opcional)

Pet               id, clinicId, name, species ('DOG'|'CAT'|'BIRD'|'RABBIT'|'RODENT'|'REPTILE'|'OTHER'),
                  breed?, sex ('MALE'|'FEMALE'), birthDate?, neutered (bool), color?, microchip?,
                  photoUrl?, deceased (bool), notes?

PetOwner          petId, ownerId, isPrimary (bool)      @@id([petId, ownerId])

WeightRecord      id, petId, weightKg (Float), date, note?

EventType         id, clinicId, name, category ('VACCINE'|'DEWORMING'|'CONSULT'|'SURGERY'|
                  'GROOMING'|'CHECKUP'|'OTHER'), species? (CSV de especies; null = todas),
                  repeatEveryDays? (null = no genera recordatorio), color?, active (bool)
                  → Esto ES el "plan sanitario" de la clínica, editable en Configuración.

Event             id, clinicId, petId, eventTypeId, date, notes?, staffUserId?, batch? (lote vacuna),
                  weightKg? (si viene, crea también un WeightRecord)

Reminder          id, clinicId, petId, eventTypeId?, title, dueDate,
                  status ('PENDING'|'NOTIFIED'|'DONE'|'CANCELLED'),
                  sourceEventId?, resolvedByEventId?, notifiedAt?, notes?

Appointment       id, clinicId, petId, startsAt, durationMin (default 30), reason,
                  status ('SCHEDULED'|'CONFIRMED'|'DONE'|'NO_SHOW'|'CANCELLED'), staffUserId?

Notification      id, clinicId, ownerId, reminderId?, appointmentId?,
                  channel ('EMAIL'|'WHATSAPP'|'IN_APP'), status ('SENT'|'FAILED'), body, sentAt

OwnerLoginToken   id, ownerId, tokenHash, expiresAt, usedAt?
```

---

## 4. Reglas de negocio (lo importante)

### 4.1 Recordatorios automáticos
Al crear un `Event`:
1. Si existe un `Reminder` **PENDING o NOTIFIED** para la misma mascota y el mismo `eventTypeId` → pasa a **DONE** con `resolvedByEventId = event.id`. (Cierra el ciclo: "se vacunó, ya no hay que avisar").
2. Si `eventType.repeatEveryDays` no es null → crear un nuevo `Reminder` PENDING con `dueDate = event.date + repeatEveryDays`, `title = eventType.name`, `sourceEventId = event.id`.
3. Si viene `weightKg` → crear `WeightRecord` con la misma fecha.
Todo en **una transacción**. Esta lógica vive en `src/server/services/events.ts` y tiene tests (vitest).

Los recordatorios también se pueden crear **a mano** (ej: "control post-cirugía en 10 días"), posponer (cambiar `dueDate`) o cancelar.

### 4.2 Urgencia (derivada, no se guarda)
- **Vencido**: `dueDate < hoy` y estado PENDING/NOTIFIED.
- **Próximo**: `dueDate` entre hoy y hoy + `clinic.reminderLeadDays`.
- **Futuro**: el resto.

### 4.3 Avisos
- `src/server/notifications/` define una interfaz `NotificationChannel { send(to, message) }`.
  - `getEmailChannel(clinic)`: Resend si hay `RESEND_API_KEY` + `EMAIL_FROM`; simulado (`ConsoleEmailChannel`) en desarrollo y siempre en la clínica demo, salvo `DEMO_EMAIL_ALLOWLIST`; deshabilitado en producción sin configurar. Ver DEPLOY.md, sección 5.
- **Botón "Avisar por WhatsApp"** en cada recordatorio/turno: abre `https://wa.me/<tel>?text=<mensaje prellenado>` y marca el recordatorio como NOTIFIED + registra `Notification` canal WHATSAPP. Cero costo, funciona hoy, y es lo que más le sirve a una veterinaria argentina.
- Job diario: `GET /api/cron/notify` protegido con header `Authorization: Bearer ${CRON_SECRET}`. Busca recordatorios PENDING dentro de la ventana de aviso + turnos de mañana, envía por email, marca NOTIFIED. Idempotente.

### 4.4 Multi-tenant y permisos
- Toda query del panel filtra por `clinicId` de la sesión. Usar helpers en `src/server/` (ej: `requireStaff()` devuelve `{ user, clinicId }`); **nunca** confiar en un `clinicId` que venga del cliente.
- Portal del dueño: solo puede ver mascotas vinculadas vía `PetOwner` a su `ownerId`. Verificar en cada página/acción.
- Roles: ADMIN (todo + configuración), VET (todo menos configuración), RECEPTION (todo menos borrar, recetar y configuración). Simple, chequeado en el servidor.

### 4.5 Login
- **Staff**: email + contraseña en `/login`.
- **Dueño**: `/c/[slug]/portal` → ingresa su email → se genera un **link mágico** (token de un solo uso, 30 min, se guarda hasheado). En modo demo (`DEMO_MODE=true`) el link se muestra en pantalla en lugar de mandarse por email.

---

## 5. Pantallas

### Panel de la veterinaria (`/panel`) — staff
| Ruta | Contenido |
|---|---|
| `/panel` | **Inicio**: saludo, KPIs (pacientes activos, turnos de hoy, recordatorios vencidos, próximos 7 días), agenda de hoy, lista "A quién avisar" con acción WhatsApp directa. |
| `/panel/duenos` | Lista con búsqueda instantánea (nombre, DNI, teléfono, nombre de mascota). Alta en drawer/dialog. |
| `/panel/duenos/[id]` | Ficha del dueño: datos de contacto, sus mascotas en cards, link para compartir acceso al portal. |
| `/panel/mascotas` | Grilla/lista con filtros por especie, búsqueda. |
| `/panel/mascotas/[id]` | **La pantalla estrella**. Header con avatar (foto o ilustración por especie), nombre, especie/raza, edad calculada ("3 años y 2 meses"), sexo, castrado, dueños. Tabs o secciones: **Línea de tiempo** de eventos, **Peso** (gráfico SVG simple con historial), **Recordatorios**, **Turnos**. Acción principal: "Registrar evento" (dialog con tipo, fecha, peso opcional, notas → muestra toast "Próxima dosis agendada para el 12/03/2027"). |
| `/panel/agenda` | Turnos por día/semana. Crear turno buscando mascota. Cambiar estado. |
| `/panel/recordatorios` | Bandeja agrupada: **Vencidos / Esta semana / Próximos**. Acciones: WhatsApp, marcar avisado, posponer, cancelar. |
| `/panel/configuracion` | Datos y marca de la clínica (nombre, logo, color primario con preview en vivo), **Plan sanitario** (tipos de evento + cada cuántos días se repiten), usuarios del staff. Solo ADMIN. |

Buscador global con **⌘K / Ctrl+K** (mascotas y dueños).

### Portal del dueño (`/c/[slug]/portal`)
Mobile-first, con la marca de la clínica. Lista de "Tus mascotas" → ficha de cada una: próximas vacunas destacadas, historial, peso, turnos. Solo lectura. Botón de contacto a la clínica (WhatsApp / teléfono).

### Landing `/`
Página simple de producto "Huella" con dos botones: **Entrar al panel** y **Portal de dueños (demo)**. En modo demo, mostrar credenciales de prueba.

---

## 6. Dirección de diseño

- Usar las skills **`impeccable`** (jerarquía, layout, tipografía, color, estados vacíos, accesibilidad) y **`emil-design-eng`** (interacciones, transiciones, estados hover/press, toasts, sensación de calidad) durante toda la construcción del front.
- Sensación buscada: **cálida, clínica y confiable**, no un admin genérico de plantilla. Mucho aire, tipografía cuidada, color de marca usado con moderación (acentos, no fondos enteros).
- El color primario viene de `clinic.primaryColor` → inyectado como CSS variable en el layout; toda la paleta de acento se deriva de ahí (ej. con `color-mix()` en oklch).
- Estados vacíos con ilustración/ícono y CTA. Skeletons en cargas. Toasts en cada acción.
- Responsive: el panel usable en tablet; el portal pensado para celular.
- Accesible: contraste AA, foco visible, navegación por teclado.

---

## 7. Datos de demo (seed)

`npm run db:seed` crea:
- Clínica **Veterinaria San Roque** (slug `san-roque`), color de marca a elección del diseño.
- Staff: `admin@sanroque.vet` (ADMIN), `vet@sanroque.vet` (VET), `recepcion@sanroque.vet` (RECEPTION) — contraseña `demo1234`.
- Plan sanitario realista: Antirrábica (365 d), Séxtuple/Quíntuple perro (365 d), Triple felina (365 d), Desparasitación interna (90 d), Desparasitación externa/pipeta (30 d), Consulta general (sin repetición), Castración (sin repetición), Control (sin repetición), Baño y corte (sin repetición).
- ~15 dueños con nombres argentinos, ~25 mascotas (mayoría perros y gatos, algún conejo/ave), historial de eventos y pesos de los últimos 2 años, recordatorios en todos los estados (algunos vencidos, varios esta semana), turnos de esta semana y la próxima. Fechas **relativas a hoy** para que la demo siempre se vea viva.
- Un dueño de demo con email conocido (`dueno@demo.vet`) con 2–3 mascotas, para probar el portal.

---

## 8. Fases de implementación

Cada fase termina con `npm run build` y `npm run lint` sin errores.

- **Fase 0 — Base**: scaffold Next.js + Tailwind + Prisma; leer las skills de diseño; definir tokens (colores, tipografía, radios, sombras, motion) y componentes base (Button, Input, Card, Dialog, Badge, Avatar, EmptyState, Skeleton, Toast). Layout del panel (sidebar + topbar).
- **Fase 1 — Datos**: schema Prisma completo, migración, seed.
- **Fase 2 — Auth staff**: login, sesión, `requireStaff()`, middleware de rutas `/panel`.
- **Fase 3 — Dueños y mascotas**: listas, búsqueda, altas/ediciones, ficha de dueño, ficha de mascota (sin eventos todavía).
- **Fase 4 — Eventos, plan sanitario y recordatorios**: servicio de eventos con la regla 4.1 + tests; timeline y gráfico de peso en la ficha; bandeja de recordatorios.
- **Fase 5 — Agenda de turnos**.
- **Fase 6 — Inicio (dashboard), avisos (WhatsApp + cron + canal email consola), buscador ⌘K**.
- **Fase 7 — Portal del dueño** (link mágico + vistas).
- **Fase 8 — Configuración** (marca, plan sanitario, usuarios) + landing.
- **Fase 9 — Pulido**: pasada completa de `impeccable` (auditoría) y `emil-design-eng` (interacciones), README con cómo correr la demo.

## 9. Futuro (no ahora)
Postgres + deploy (Vercel/Railway), WhatsApp Business API, email real (Resend), subida de fotos a storage, facturación, historia clínica completa, alta self-service de nuevas clínicas, app móvil.

## 10. Paridad con MyVete (diciembre 2026)

Referencia: la propuesta pública de MyVete al Colegio de Veterinarios de la Provincia de Buenos Aires (mayo 2022) y su ficha en ComparaSoftware. El sitio myvete.com bloquea el acceso automatizado. Huella tiene que cubrir todo lo de MyVete y conservar lo propio (portal del dueño, avisos por WhatsApp, marca por clínica, análisis de cobros).

### Ya cubierto
Registro y búsqueda de clientes y pacientes · historia clínica en línea de tiempo · vacunas y desparasitaciones aplicadas y programadas con aviso automático · agenda de turnos con profesional · próximos controles desde la ficha · cobros con medios de pago y análisis · usuarios con roles · foto de la mascota · multi-dispositivo y nube.

### Falta (por fase)
- **Fase 10 — Historia clínica completa**
  - adjuntos multimedia (imágenes, video, audio y documentos) en cada atención y estudios con informes adjuntos;
  - búsqueda de palabras en el historial;
  - fichas imprimibles: ficha clínica, certificado de vacunación y certificado de desparasitación;
  - dictado por voz;
  - datos del paciente (adoptado) y del cliente (segmentos, derivado por colega con contacto);
  - transferir mascota a otro dueño;
  - búsqueda avanzada de pacientes.
- **Fase 11 — Catálogo, ventas, compras y stock**
  - productos y servicios con código, código de barras, precio, costo, descuento, stock mínimo y máximo, proveedor, precio fraccionable o abierto, y rubros;
  - ventas a cliente o consumidor final, con descuentos, varios medios de pago por comprobante, descuento automático de stock, historial de comprobantes y vendedor/comisiones;
  - comanda desde la consulta, que el mostrador cobra;
  - preventa;
  - compras por proveedor, que actualizan costo, margen, precio y stock;
  - movimientos de stock, kardex y stock valorizado;
  - lector de código de barras;
  - alertas de stock bajo.
- **Fase 12 — Caja y cuentas corrientes**
  - ingresos y egresos por concepto;
  - cuenta corriente de clientes (deuda y pagos) y de proveedores;
  - posición económica (caja + deuda de clientes − deuda con proveedores);
  - ranking de deudores.
- **Fase 13 — Turnos y sala de espera**
  - tipos de servicio;
  - agenda por profesional y vista global;
  - aviso automático antes del turno;
  - cola de espera por servicio (consulta, baño, peluquería, radiología…), con comunicación entre mostrador y profesional.
- **Fase 14 — Internación y guardería**
  - estadías con período y evolución clínica;
  - productos y servicios aplicados, con cargo a la cuenta del cliente;
  - epicrisis o informe de alta, imprimible y enviable por email.
- **Fase 15 — Estadísticas, reportes y BI**
  - **Indicadores:**
    - clientes, pacientes y visitas (totales, por zona y evolución anual);
    - vacunas y desparasitaciones (aplicadas, vencidas y ranking de vencidos);
    - ventas y productos más vendidos.
  - **Reportes:**
    - bitácora de visitas;
    - clientes sin actividad;
    - deuda de clientes;
    - ventas por rubro;
    - vencidos.
  - **Cubos de análisis** (tabla dinámica simple).
- **Fase 16 — Extras**
  - asistente de voz que lee la agenda y la historia;
  - ayuda en la app;
  - canal SMS (además de WhatsApp y email);
  - sucursales;
  - backups automáticos;
  - cuota de almacenamiento.

- **Hecho fuera de esas fases: recetas y consentimientos** (`PetDocument`)
  - se emiten desde la ficha y quedan guardados para reimprimir; no se editan, se eliminan y se vuelven a hacer;
  - copian profesional, matrícula, firmante y peso como estaban al emitirse;
  - pendiente: firma del dueño desde el portal.

MyVete aclara que sus ventas no emiten ticket fiscal. La factura electrónica AFIP/ARCA queda como mejora posible, no como paridad.

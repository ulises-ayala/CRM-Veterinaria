# Desplegar Huella en Vercel

La app necesita tres cosas fuera del código: una base **Postgres (Neon)**, un **Blob store** para fotos y adjuntos, y unas pocas **variables de entorno**. Todo se crea desde el panel de Vercel; tarda unos 10 minutos.

## 1. Base de datos: Neon Postgres

1. En Vercel → tu proyecto → **Storage** → **Create Database** → **Neon (Serverless Postgres)**.
2. Región: **São Paulo (sa-east-1)**. Es la más cercana a Argentina y coincide con la región de las funciones (`gru1`, en `vercel.json`).
3. Conectala al proyecto para *Production* y *Preview*. Vercel agrega solo `DATABASE_URL` y `DATABASE_URL_UNPOOLED`.

**Si ya creaste el proyecto directamente en neon.tech**, no hace falta la integración: en Neon → **Connect**, copiá la cadena con *Connection pooling* activado (host con `-pooler`) como `DATABASE_URL` y la misma sin pooling como `DATABASE_URL_UNPOOLED`, y cargalas en Vercel → **Environment Variables** (Production y Preview).

Las migraciones corren solas en cada deploy (`vercel-build` → `prisma migrate deploy`).

## 2. Archivos: Vercel Blob

1. **Storage** → **Create** → **Blob**, con acceso **Private**.
2. Conectalo al proyecto. Vercel agrega `BLOB_READ_WRITE_TOKEN` o, en los stores nuevos, `BLOB_STORE_ID`: la app reconoce las dos.
3. Hacé un **Redeploy** para que tome la variable.

Las fotos de mascotas y los adjuntos de la historia clínica se guardan ahí. **Sin Blob también funciona**: los archivos van a la tabla `StoredFile` de Neon. Para la demo alcanza; con clínicas reales conviene Blob, porque los adjuntos ocupan el espacio de la base. Los archivos ya guardados en la base se siguen leyendo después de conectar Blob. La app los sirve con su propio control de acceso, por clínica y por dueño. Límite práctico por archivo: **4,5 MB**, el máximo que acepta una función de Vercel.

## 3. Variables de entorno

En **Settings → Environment Variables**:

| Variable | Valor |
|---|---|
| `SESSION_SECRET` | String aleatorio de 32+ caracteres. En PowerShell: `$b = New-Object byte[] 48; [Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($b); [Convert]::ToBase64String($b)` |
| `CRON_SECRET` | Otro string aleatorio (protege `/api/cron/*`) |
| `DEMO_MODE` | `true` para la demo pública. **Sacalo** para una clínica real. |
| `APP_URL` | Opcional: `https://tu-dominio` para los links de los correos |

Después de cargarlas: **Deployments → … → Redeploy**.

## 4. Cargar la demo

La base arranca vacía. La primera vez, cargá la clínica de ejemplo de una de estas dos formas:

- Vercel → **Settings → Cron Jobs** → `/api/cron/demo-reset` → **Run**, o
- desde una terminal:

```powershell
curl.exe -H "Authorization: Bearer TU_CRON_SECRET" https://tu-app.vercel.app/api/cron/demo-reset
```

Responde `{"ok":true,...}` en unos 20–40 segundos. Desde ahí, el cron la **reinicia cada día a las 06:00 (hora argentina)**: los datos vuelven a estar frescos y relativos a la fecha, y se borra lo que hayan tocado los visitantes (también las fotos subidas). Solo toca la clínica `san-roque` y solo si `DEMO_MODE=true`.

Credenciales: panel `admin@sanroque.vet` / `demo1234` · portal `/c/san-roque/portal` con `dueno@demo.vet` (el link mágico aparece en pantalla).

## Crons

| Ruta | Horario (UTC) | Qué hace |
|---|---|---|
| `/api/cron/demo-reset` | 09:00 | Recarga la demo (solo con `DEMO_MODE=true`) |
| `/api/cron/notify` | 12:00 | Avisos de recordatorios y turnos |

El plan Hobby de Vercel permite un cron **diario** como máximo. En Pro conviene pasar `notify` a cada hora (`0 * * * *`).

## Local

`npm run dev` levanta un Postgres embebido (puerto 5433, carpeta `.pgdata/`), sin Docker. Para cargar la demo: `npm run db:reset`. Para apagarlo: `npm run db:stop`.

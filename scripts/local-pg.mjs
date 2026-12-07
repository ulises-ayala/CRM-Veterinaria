#!/usr/bin/env node
/**
 * Postgres local sin Docker (binarios de `embedded-postgres`). En producción la base es Neon;
 * acá levantamos el mismo motor (Postgres 17) en `.pgdata/`, puerto 5433, usuario `postgres` sin contraseña.
 *
 *   node scripts/local-pg.mjs start    → inicializa (la primera vez) y arranca en segundo plano (idempotente)
 *   node scripts/local-pg.mjs stop
 *   node scripts/local-pg.mjs status
 *
 * Bases: `huella` (dev, ver .env) y `huella_test` (vitest la recrea en cada corrida).
 */
import { execFileSync, spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
export const PG_PORT = Number(process.env.LOCAL_PG_PORT ?? 5433);
const DATA = path.join(ROOT, ".pgdata");
const LOG = path.join(ROOT, ".pgdata.log");

function binDir() {
  const platform = { win32: "windows", darwin: "darwin", linux: "linux" }[process.platform];
  const dir = path.join(ROOT, "node_modules", "@embedded-postgres", `${platform}-${process.arch}`, "native", "bin");
  if (!fs.existsSync(dir)) throw new Error(`No están los binarios de Postgres para ${process.platform}-${process.arch} (${dir}). Corré npm install.`);
  return dir;
}
const exe = (name) => path.join(binDir(), process.platform === "win32" ? `${name}.exe` : name);

export function isRunning() {
  if (!fs.existsSync(path.join(DATA, "PG_VERSION"))) return false;
  return spawnSync(exe("pg_ctl"), ["status", "-D", DATA], { stdio: "ignore" }).status === 0;
}

export function startLocalPg({ quiet = false } = {}) {
  if (!fs.existsSync(path.join(DATA, "PG_VERSION"))) {
    if (!quiet) console.log("Inicializando Postgres local en .pgdata/ …");
    execFileSync(exe("initdb"), ["-D", DATA, "-U", "postgres", "--auth=trust", "-E", "UTF8", "--no-locale"], { stdio: quiet ? "ignore" : "inherit" });
  }
  if (isRunning()) {
    if (!quiet) console.log(`Postgres local ya está corriendo en el puerto ${PG_PORT}.`);
    return;
  }
  // pg_ctl lo deja corriendo en segundo plano aunque este proceso termine.
  execFileSync(exe("pg_ctl"), ["start", "-D", DATA, "-l", LOG, "-w", "-o", `-p ${PG_PORT} -c listen_addresses=localhost`], { stdio: quiet ? "ignore" : "inherit" });
  if (!quiet) console.log(`Postgres local listo en postgresql://postgres@localhost:${PG_PORT}`);
}

export function stopLocalPg() {
  if (!isRunning()) return console.log("Postgres local no está corriendo.");
  execFileSync(exe("pg_ctl"), ["stop", "-D", DATA, "-m", "fast", "-w"], { stdio: "inherit" });
}

const cmd = process.argv[2];
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  if (cmd === "start") startLocalPg();
  else if (cmd === "stop") stopLocalPg();
  else if (cmd === "status") console.log(isRunning() ? `Corriendo en el puerto ${PG_PORT}` : "Detenido");
  else {
    console.error("Uso: node scripts/local-pg.mjs start|stop|status");
    process.exit(1);
  }
}

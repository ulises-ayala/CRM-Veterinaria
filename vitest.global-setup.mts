import { execSync } from "node:child_process";
// @ts-expect-error: script .mjs sin tipos
import { startLocalPg } from "./scripts/local-pg.mjs";

const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL ?? "postgresql://postgres@localhost:5433/huella_test";

/** Base Postgres limpia (migraciones reales) para los tests de servicios. Levanta el Postgres local si hace falta. */
export default function setup() {
  if (!process.env.TEST_DATABASE_URL) startLocalPg({ quiet: true });
  const env = { ...process.env, DATABASE_URL: TEST_DATABASE_URL, DATABASE_URL_UNPOOLED: TEST_DATABASE_URL };
  // Base exclusiva de tests: se vacía el esquema (si la base ya existe) y se aplican las migraciones desde cero.
  try {
    execSync("npx prisma db execute --stdin", { input: "DROP SCHEMA IF EXISTS public CASCADE; CREATE SCHEMA public;", stdio: "pipe", env });
  } catch {
    /* primera corrida: la base todavía no existe; migrate deploy la crea */
  }
  execSync("npx prisma migrate deploy", { stdio: "pipe", env });
}

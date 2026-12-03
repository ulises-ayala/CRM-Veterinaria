import { execSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const TEST_DB = path.resolve(import.meta.dirname, "prisma", "test.db");

/** Crea una base SQLite limpia (migraciones reales) para los tests de servicios. */
export default function setup() {
  for (const f of [TEST_DB, `${TEST_DB}-journal`]) if (fs.existsSync(f)) fs.rmSync(f);
  execSync("npx prisma migrate deploy", {
    stdio: "pipe",
    env: { ...process.env, DATABASE_URL: "file:./test.db" },
  });
  return () => {
    for (const f of [TEST_DB, `${TEST_DB}-journal`]) if (fs.existsSync(f)) fs.rmSync(f, { force: true });
  };
}

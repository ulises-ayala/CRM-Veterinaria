/* Asigna Pet.photoUrl (public/images/pets/<slug>.webp) en la base actual, sin resetearla. */
import { PrismaClient } from "@prisma/client";
import { existsSync } from "node:fs";
import { join } from "node:path";

const db = new PrismaClient();
const slug = (n: string) => n.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

async function main() {
  const clinic = await db.clinic.findUnique({ where: { slug: "san-roque" } });
  if (!clinic) throw new Error("No existe la clínica san-roque. Corré el seed primero.");
  const pets = await db.pet.findMany({ where: { clinicId: clinic.id } });
  let updated = 0;
  const missing: string[] = [];
  for (const p of pets) {
    const file = `${slug(p.name)}.webp`;
    if (!existsSync(join(process.cwd(), "public", "images", "pets", file))) {
      missing.push(p.name);
      continue;
    }
    await db.pet.update({ where: { id: p.id }, data: { photoUrl: `/images/pets/${file}` } });
    updated++;
  }
  console.log(`photoUrl actualizado en ${updated}/${pets.length} mascotas.`);
  if (missing.length) console.log("Sin foto:", missing.join(", "));
}

main().finally(() => db.$disconnect());

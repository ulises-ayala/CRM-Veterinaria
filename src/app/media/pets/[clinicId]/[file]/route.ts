import { readFile } from "node:fs/promises";
import { db } from "@/server/db";
import { OWNER_COOKIE, STAFF_COOKIE, readSession } from "@/server/auth/session";
import { petPhotoStorageRoot, resolvePetPhotoFile } from "@/server/services/pet-photos";
import { ensureLocalFile } from "@/server/file-mirror";

export const dynamic = "force-dynamic";

const notFound = () => new Response("Not found", { status: 404 });

/**
 * Sirve las fotos subidas de mascotas. Acceso: staff de la clínica de la mascota, o un dueño
 * vinculado a esa mascota. La clínica para autorizar sale de la base, no de la URL.
 */
export async function GET(_req: Request, { params }: { params: Promise<{ clinicId: string; file: string }> }) {
  const { clinicId, file } = await params;
  const url = `/media/pets/${clinicId}/${file}`;
  const path = resolvePetPhotoFile(url);
  if (!path) return notFound();

  const pet = await db.pet.findFirst({ where: { photoUrl: url }, select: { id: true, clinicId: true } });
  if (!pet) return notFound();

  let allowed = false;
  const staff = await readSession(STAFF_COOKIE);
  if (staff && staff.typ === "staff" && staff.clinicId === pet.clinicId) {
    allowed = !!(await db.staffUser.findFirst({ where: { id: staff.sub, clinicId: pet.clinicId }, select: { id: true } }));
  }
  if (!allowed) {
    const owner = await readSession(OWNER_COOKIE);
    if (owner && owner.typ === "owner" && owner.clinicId === pet.clinicId) {
      allowed = !!(await db.petOwner.findFirst({
        where: { petId: pet.id, ownerId: owner.sub, owner: { clinicId: pet.clinicId } },
        select: { petId: true },
      }));
    }
  }
  if (!allowed) return notFound();

  try {
    if (!(await ensureLocalFile(db, petPhotoStorageRoot(), path))) return notFound();
    const bytes = await readFile(path);
    return new Response(new Uint8Array(bytes), {
      headers: {
        "Content-Type": "image/webp",
        "Cache-Control": "private, max-age=86400",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return notFound();
  }
}

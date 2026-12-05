import { NextResponse } from "next/server";
import { db } from "@/server/db";
import { getRouteStaff } from "@/server/auth/route-auth";
import { ATTACHMENT_ABSOLUTE_MAX, saveAttachmentFromStream } from "@/server/services/attachments";
import { DomainError } from "@/server/services/events";
import { revalidatePath } from "next/cache";

export const dynamic = "force-dynamic";

const fail = (error: string, status: number) => NextResponse.json({ ok: false, error }, { status });

/**
 * Sube un adjunto a una atención. El cuerpo ES el archivo (streaming a disco, sin multipart):
 *   POST /api/attachments?eventId=…&name=foto.jpg   Content-Type: <tipo declarado>
 * La clínica sale de la sesión; la atención se verifica contra ella.
 */
export async function POST(req: Request) {
  const staff = await getRouteStaff();
  if (!staff) return fail("Tu sesión venció. Ingresá de nuevo.", 401);

  // Defensa CSRF extra: si el navegador manda Origin, tiene que ser este mismo sitio.
  const origin = req.headers.get("origin");
  if (origin && new URL(origin).host !== req.headers.get("host")) return fail("Origen no permitido.", 403);

  const url = new URL(req.url);
  const eventId = url.searchParams.get("eventId") ?? "";
  const name = url.searchParams.get("name") ?? "archivo";
  if (!eventId || !req.body) return fail("Falta el archivo.", 400);
  const len = Number(req.headers.get("content-length"));
  if (Number.isFinite(len) && len > ATTACHMENT_ABSOLUTE_MAX) return fail("El archivo es demasiado pesado.", 413);

  try {
    const att = await saveAttachmentFromStream(db, {
      clinicId: staff.clinicId,
      eventId,
      staffUserId: staff.user.id,
      fileName: name,
      declaredType: req.headers.get("content-type") ?? "",
      body: req.body,
      contentLength: Number.isFinite(len) && len > 0 ? len : null,
    });
    revalidatePath(`/panel/mascotas/${att.petId}`);
    return NextResponse.json({ ok: true, id: att.id, kind: att.kind, fileName: att.fileName });
  } catch (e) {
    if (e instanceof DomainError) return fail(e.message, 400);
    console.error("[attachments]", e);
    return fail("No pudimos guardar el archivo. Probá de nuevo.", 500);
  }
}

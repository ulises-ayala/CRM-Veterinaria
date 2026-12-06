import { NextResponse, type NextRequest } from "next/server";
import { db } from "@/server/db";
import { STAFF_COOKIE, readSession } from "@/server/auth/session";
import { BLOCKING_STATUSES } from "@/lib/appointments";
import { hoursForDate, parseBusinessHours } from "@/lib/business-hours";
import { dayRange, minutesOfDay, parseDateInput, toLocalDateInput } from "@/lib/dates";

export const dynamic = "force-dynamic";

/**
 * Turnos que ocupan horario en un día (para sugerir horarios libres al agendar).
 * Devuelve solo intervalos, sin datos personales. El clinicId sale SIEMPRE de la sesión.
 */
export async function GET(req: NextRequest) {
  const session = await readSession(STAFF_COOKIE);
  if (!session || session.typ !== "staff") return NextResponse.json({ busy: [] }, { status: 401 });
  const user = await db.staffUser.findFirst({
    where: { id: session.sub, clinicId: session.clinicId },
    select: { clinicId: true, clinic: { select: { timezone: true, businessHours: true } } },
  });
  if (!user) return NextResponse.json({ busy: [] }, { status: 401 });

  const day = parseDateInput(req.nextUrl.searchParams.get("date") ?? "");
  if (!day) return NextResponse.json({ busy: [] }, { status: 400 });
  const exclude = req.nextUrl.searchParams.get("exclude");
  const tz = user.clinic.timezone;
  const { start, end } = dayRange(day, tz);

  const appts = await db.appointment.findMany({
    where: {
      clinicId: user.clinicId,
      startsAt: { gte: start, lt: end },
      status: { in: [...BLOCKING_STATUSES] },
      ...(exclude ? { id: { not: exclude } } : {}),
    },
    select: { startsAt: true, durationMin: true, staffUserId: true },
  });
  const now = new Date();
  const dateKey = req.nextUrl.searchParams.get("date") ?? "";
  return NextResponse.json({
    // Horario de atención de ese día (null = cerrado): las horas sugeridas salen de acá.
    hours: hoursForDate(parseBusinessHours(user.clinic.businessHours), dateKey),
    busy: appts.map((a) => {
      const s = minutesOfDay(a.startsAt, tz);
      return { start: s, end: s + a.durationMin, staffId: a.staffUserId };
    }),
    // Si el día es hoy, los horarios anteriores a "ahora" no se sugieren.
    nowMin: toLocalDateInput(now, tz) === req.nextUrl.searchParams.get("date") ? minutesOfDay(now, tz) : null,
  });
}

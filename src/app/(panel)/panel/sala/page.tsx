import type { Metadata } from "next";
import { requireStaff } from "@/server/auth/staff";
import { db } from "@/server/db";
import { listAppointments } from "@/server/services/appointments";
import { listServiceTypes } from "@/server/services/service-types";
import { listBoard, pendingSaleByPet, toTicketView, unreadMessages } from "@/server/services/waiting";
import { SalaBoard } from "@/components/sala/sala-board";
import type { CheckInAppt } from "@/components/sala/checkin-dialog";
import { dayRange, formatTime, todayDate } from "@/lib/dates";
import { fullName } from "@/lib/format";
import { canStay } from "@/lib/stays";

export const metadata: Metadata = { title: "Sala de espera" };

export default async function SalaPage({ searchParams }: { searchParams: Promise<{ ticket?: string }> }) {
  const { clinicId, clinic, user } = await requireStaff();
  const sp = await searchParams;
  const tz = clinic.timezone;
  const { start, end } = dayRange(todayDate(tz), tz);

  const [board, unread, appts, pets, serviceTypes] = await Promise.all([
    listBoard(db, clinicId, start),
    unreadMessages(db, clinicId, user.id),
    listAppointments(db, clinicId, start, end),
    db.pet.findMany({
      where: { clinicId, deceased: false },
      orderBy: { name: "asc" },
      include: { owners: { include: { owner: true }, orderBy: { isPrimary: "desc" }, take: 1 } },
    }),
    listServiceTypes(db, clinicId, { onlyActive: true }),
  ]);

  const toPay = board.active.filter((t) => t.status === "READY_TO_PAY").map((t) => t.petId);
  const sales = await pendingSaleByPet(db, clinicId, toPay);
  const unreadBy = new Map(unread.map((u) => [u.ticketId, u]));
  const view = (r: (typeof board.active)[number]) => toTicketView(r, { timeZone: tz, unread: unreadBy.get(r.id), pendingSaleId: sales.get(r.petId) ?? null });

  const inRoom = new Set(board.active.map((t) => t.appointment?.id).filter(Boolean));
  const checkInAppts: CheckInAppt[] = appts
    .filter((a) => (a.status === "SCHEDULED" || a.status === "CONFIRMED") && !inRoom.has(a.id))
    .map((a) => ({
      id: a.id,
      time: formatTime(a.startsAt, tz),
      petName: a.pet.name,
      species: a.pet.species,
      photoUrl: a.pet.photoUrl,
      ownerName: a.pet.owners[0] ? fullName(a.pet.owners[0].owner) : null,
      reason: a.reason,
      serviceName: a.serviceType?.name ?? null,
      serviceColor: a.serviceType?.color ?? null,
      staffName: a.staffUser?.name ?? null,
    }));

  return (
    <SalaBoard
      tickets={board.active.map(view)}
      past={board.past.map(view)}
      meId={user.id}
      serverNow={Date.now()}
      checkInAppts={checkInAppts}
      pets={pets.map((p) => ({ value: p.id, label: p.name, hint: p.owners[0] ? fullName(p.owners[0].owner) : undefined, species: p.species, photoUrl: p.photoUrl }))}
      serviceTypes={serviceTypes.map((t) => ({ id: t.id, name: t.name, area: t.area, color: t.color, durationMin: t.defaultDurationMin }))}
      initialOpenId={sp.ticket}
      canHospitalize={canStay(user.role, "HOSPITALIZATION", "admit")}
    />
  );
}

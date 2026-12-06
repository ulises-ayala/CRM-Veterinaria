import type { Metadata } from "next";
import { requireStaff } from "@/server/auth/staff";
import { db } from "@/server/db";
import { activeStayCount, kennelMap, listBoard, listStayHistory, stayCalendar } from "@/server/services/stay-queries";
import { StayHeader, type StayView } from "@/components/stays/stay-header";
import { StayBoard } from "@/components/stays/stay-board";
import { StayCalendar } from "@/components/stays/stay-calendar";
import { StayHistory } from "@/components/stays/stay-history";
import { addDays, toDateInput, todayDate } from "@/lib/dates";
import { fullName, plural } from "@/lib/format";
import { canStay } from "@/lib/stays";

export const metadata: Metadata = { title: "Internación" };

const CAL_DAYS = 21;

export default async function InternacionPage({ searchParams }: { searchParams: Promise<{ vista?: string; nuevo?: string; mascota?: string; ticket?: string }> }) {
  const { clinicId, clinic, user } = await requireStaff();
  const sp = await searchParams;
  const tz = clinic.timezone;
  const now = new Date();
  const today = todayDate(tz, now);
  const view: StayView = sp.vista === "calendario" || sp.vista === "historial" ? sp.vista : "tablero";
  const canHospitalize = canStay(user.role, "HOSPITALIZATION", "admit");

  const [board, kennels, pets, staff, rates, activeCount] = await Promise.all([
    listBoard(db, clinicId, now, tz),
    kennelMap(db, clinicId),
    db.pet.findMany({
      where: { clinicId, deceased: false, stays: { none: { status: "ACTIVE" } } },
      orderBy: { name: "asc" },
      include: { owners: { include: { owner: true }, orderBy: { isPrimary: "desc" }, take: 1 } },
    }),
    db.staffUser.findMany({ where: { clinicId, role: { in: ["ADMIN", "VET"] } }, orderBy: { name: "asc" }, select: { id: true, name: true } }),
    db.product.findMany({ where: { clinicId, kind: "SERVICE", active: true, priceMode: "FIXED" }, orderBy: { name: "asc" }, select: { id: true, name: true, priceCents: true } }),
    activeStayCount(db, clinicId),
  ]);

  const occupied = new Map(board.cards.filter((c) => c.status === "ACTIVE" && c.kennelId).map((c) => [c.kennelId!, c]));
  const kennelOptions = kennels.map((k) => ({ id: k.id, name: k.name, area: k.area, size: k.size, occupiedBy: occupied.get(k.id)?.petName ?? null }));
  const tiles = kennels.map((k) => ({ id: k.id, name: k.name, area: k.area, size: k.size, stayId: occupied.get(k.id)?.id ?? null, petName: occupied.get(k.id)?.petName ?? null }));

  const hosp = board.cards.filter((c) => c.status === "ACTIVE" && c.kind === "HOSPITALIZATION").length;
  const overdue = board.doses.filter((d) => d.state === "OVERDUE").length;
  const summary =
    activeCount === 0
      ? "No hay nadie internado ni en la guardería."
      : `${plural(hosp, "paciente internado", "pacientes internados")} · ${plural(activeCount - hosp, "mascota en guardería", "mascotas en guardería")}${overdue > 0 ? ` · ${plural(overdue, "dosis atrasada", "dosis atrasadas")}` : ""}.`;

  const [rows, history] = await Promise.all([
    view === "calendario" ? stayCalendar(db, clinicId, today, CAL_DAYS, tz) : Promise.resolve([]),
    view === "historial" ? listStayHistory(db, clinicId) : Promise.resolve([]),
  ]);

  return (
    <>
      <StayHeader
        view={view}
        summary={summary}
        canHospitalize={canHospitalize}
        pets={pets.map((p) => ({ value: p.id, label: p.name, hint: p.owners[0] ? fullName(p.owners[0].owner) : undefined, species: p.species, photoUrl: p.photoUrl }))}
        kennels={kennelOptions}
        staff={staff}
        rates={rates}
        currentStaffId={user.id}
        todayInput={toDateInput(today)}
        tomorrowInput={toDateInput(addDays(today, 1))}
        initialOpen={sp.nuevo === "hospitalizacion" || sp.nuevo === "guarderia" ? sp.nuevo : undefined}
        defaultPetId={sp.mascota}
        ticketId={sp.ticket}
      />
      {view === "tablero" && (
        <StayBoard cards={board.cards} doses={board.doses} kennels={tiles} role={user.role} serverNow={now.getTime()} timeZone={tz} canHospitalize={canHospitalize} />
      )}
      {view === "calendario" && <StayCalendar rows={rows} from={today} days={CAL_DAYS} />}
      {view === "historial" && <StayHistory rows={history} />}
    </>
  );
}

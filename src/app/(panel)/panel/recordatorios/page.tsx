import type { Metadata } from "next";
import { requireStaff } from "@/server/auth/staff";
import { db } from "@/server/db";
import { listOpenReminders } from "@/server/services/reminders";
import { PageHeader } from "@/components/ui/page-header";
import { EmptyState } from "@/components/ui/empty-state";
import { Card } from "@/components/ui/card";
import { ReminderInbox, type ReminderGroup } from "@/components/reminders/reminder-inbox";
import type { ReminderRowData } from "@/components/reminders/reminder-row";
import { NewReminderDialog } from "@/components/reminders/new-reminder-dialog";
import type { PetOption } from "@/components/agenda/pet-picker";
import { ILLUSTRATIONS } from "@/lib/assets";
import { formatDate, relativeDays, todayDate, toDateInput } from "@/lib/dates";
import { fullName, whatsappLink } from "@/lib/format";
import { reminderUrgency, type Urgency } from "@/lib/reminders";
import { reminderMessage } from "@/lib/messages";

export const metadata: Metadata = { title: "Recordatorios" };

const GROUPS: { key: Urgency; title: string; hint: string; dot: string }[] = [
  { key: "OVERDUE", title: "Vencidos", hint: "Ya pasó la fecha: avisá cuanto antes.", dot: "bg-danger" },
  { key: "SOON", title: "Esta semana", hint: "Vencen en los próximos días.", dot: "bg-warn" },
  { key: "FUTURE", title: "Programados", hint: "Todavía hay tiempo.", dot: "bg-ink-3/50" },
];

export default async function RemindersPage() {
  const { clinicId, clinic } = await requireStaff();
  const today = todayDate(clinic.timezone);
  const todayInput = toDateInput(today);

  const [reminders, pets] = await Promise.all([
    listOpenReminders(db, clinicId),
    db.pet.findMany({
      where: { clinicId, deceased: false },
      orderBy: { name: "asc" },
      include: { owners: { include: { owner: true }, orderBy: { isPrimary: "desc" }, take: 1 } },
    }),
  ]);

  const rows = reminders.map((r) => {
    const urgency = reminderUrgency(r.dueDate, today, clinic.reminderLeadDays);
    const owner = r.pet.owners[0]?.owner;
    const msg = reminderMessage({ ownerFirstName: owner?.firstName, clinicName: clinic.name, petName: r.pet.name, title: r.title, dueDate: r.dueDate, overdue: urgency === "OVERDUE" });
    const row: ReminderRowData = {
      id: r.id, petId: r.petId, petName: r.pet.name, species: r.pet.species, photoUrl: r.pet.photoUrl,
      title: r.title, dueInput: toDateInput(r.dueDate), dueLabel: formatDate(r.dueDate),
      relative: relativeDays(r.dueDate, today), urgency, status: r.status as "PENDING" | "NOTIFIED", notes: r.notes,
      ownerId: owner?.id ?? null, ownerName: owner ? fullName(owner) : null, waHref: whatsappLink(owner?.phone, msg), message: msg,
    };
    return row;
  });

  const petOptions: PetOption[] = pets.map((p) => ({
    value: p.id,
    label: p.name,
    hint: p.owners[0] ? fullName(p.owners[0].owner) : undefined,
    species: p.species,
    photoUrl: p.photoUrl,
  }));
  const toNotify = rows.filter((r) => r.urgency !== "FUTURE" && r.status === "PENDING").length;
  const groups: ReminderGroup[] = GROUPS.map((g) => ({ ...g, rows: rows.filter((r) => r.urgency === g.key) })).filter((g) => g.rows.length > 0);

  return (
    <>
      <PageHeader
        title="Recordatorios"
        titleMuted={rows.length > 0 ? <><span className="tnum">{rows.length}</span><span className="sr-only"> pendientes</span></> : undefined}
        description={
          rows.length === 0
            ? "No hay nada pendiente."
            : toNotify > 0
              ? `${toNotify} ${toNotify === 1 ? "dueño para avisar" : "dueños para avisar"} ahora. Un toque y se abre el WhatsApp con el mensaje listo.`
              : "Todos los avisos urgentes ya salieron."
        }
        actions={<NewReminderDialog pets={petOptions} today={todayInput} variant="primary" />}
      />

      {rows.length === 0 ? (
        <Card>
          <EmptyState
            illustration={ILLUSTRATIONS.emptyReminders}
            title="Todo al día"
            description="No hay recordatorios pendientes. Cuando registres una vacuna, el próximo aviso se agenda solo."
            className="py-16"
          />
        </Card>
      ) : (
        <ReminderInbox groups={groups} today={todayInput} />
      )}
    </>
  );
}

import type { Metadata } from "next";
import { PartyPopper } from "lucide-react";
import { requireStaff } from "@/server/auth/staff";
import { db } from "@/server/db";
import { listOpenReminders } from "@/server/services/reminders";
import { PageHeader } from "@/components/ui/page-header";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { ReminderRow, type ReminderRowData } from "@/components/reminders/reminder-row";
import { NewReminderDialog } from "@/components/reminders/new-reminder-dialog";
import { formatDate, relativeDays, todayDate, toDateInput } from "@/lib/dates";
import { fullName, whatsappLink } from "@/lib/format";
import { reminderUrgency, URGENCY_LABEL, type Urgency } from "@/lib/reminders";
import { reminderMessage } from "@/lib/messages";
import { cn } from "@/lib/format";

export const metadata: Metadata = { title: "Recordatorios" };

const GROUPS: { key: Urgency; hint: string; dot: string }[] = [
  { key: "OVERDUE", hint: "Ya pasó la fecha: avisá cuanto antes.", dot: "bg-danger" },
  { key: "SOON", hint: "Vencen en los próximos días.", dot: "bg-warn" },
  { key: "FUTURE", hint: "Todavía hay tiempo.", dot: "bg-ink-3/50" },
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
      id: r.id, petId: r.petId, petName: r.pet.name, title: r.title, dueInput: toDateInput(r.dueDate), dueLabel: formatDate(r.dueDate),
      relative: relativeDays(r.dueDate, today), urgency, status: r.status as "PENDING" | "NOTIFIED", notes: r.notes,
      ownerId: owner?.id ?? null, ownerName: owner ? fullName(owner) : null, waHref: whatsappLink(owner?.phone, msg), message: msg,
    };
    return row;
  });

  const petOptions = pets.map((p) => ({ value: p.id, label: p.name, hint: p.owners[0] ? fullName(p.owners[0].owner) : undefined }));
  const toNotify = rows.filter((r) => r.urgency !== "FUTURE" && r.status === "PENDING").length;

  return (
    <>
      <PageHeader
        title="Recordatorios"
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
          <EmptyState icon={<PartyPopper />} title="Todo al día" description="No hay recordatorios pendientes. Cuando registres una vacuna, el próximo aviso se agenda solo." />
        </Card>
      ) : (
        <div className="space-y-7">
          {GROUPS.map((g, gi) => {
            const items = rows.filter((r) => r.urgency === g.key);
            if (items.length === 0) return null;
            return (
              <section key={g.key} className="rise" style={{ ["--i" as string]: gi }} aria-labelledby={`g-${g.key}`}>
                <div className="mb-3 flex items-baseline gap-3">
                  <span className={cn("size-2.5 translate-y-px self-center rounded-full", g.dot)} aria-hidden />
                  <h2 id={`g-${g.key}`} className="text-[22px]">{URGENCY_LABEL[g.key]}</h2>
                  <span className="tnum text-sm font-medium text-ink-3">{items.length}</span>
                  <span className="hidden text-[13px] text-ink-3 sm:inline">{g.hint}</span>
                </div>
                <Card>
                  <ul className="divide-y divide-line">
                    {items.map((r) => <ReminderRow key={r.id} r={r} today={todayInput} />)}
                  </ul>
                </Card>
              </section>
            );
          })}
        </div>
      )}
    </>
  );
}


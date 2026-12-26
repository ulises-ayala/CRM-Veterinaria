import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BedDouble, Bone, BellRing, CalendarDays, ShoppingCart, Wallet, ChevronLeft, ChevronRight, HeartHandshake, History, MessageCircle, Mars, Scale, ScrollText, SearchX, Venus } from "lucide-react";
import { requireStaff } from "@/server/auth/staff";
import { listServiceTypes } from "@/server/services/service-types";
import { can } from "@/server/auth/permissions";
import { db } from "@/server/db";
import { getPetDetail } from "@/server/services/pets";
import { Badge } from "@/components/ui/badge";
import { SearchInput } from "@/components/ui/search-input";
import { PetDocumentsMenu } from "@/components/pets/pet-documents-menu";
import { PetDocumentsSection } from "@/components/pets/pet-documents-section";
import { listPetDocuments } from "@/server/services/pet-documents";
import type { PetDocumentKind } from "@/lib/pet-documents";
import { eventMatches } from "@/lib/history-search";
import { listPetTransfers } from "@/server/services/transfers";
import { formatBytes } from "@/lib/file-type";
import { PetPhotoMenu } from "@/components/pets/pet-photo-picker";
import { Section } from "@/components/ui/section";
import { AdmitButton } from "@/components/stays/admit-dialog";
import { petCurrentStay, petReservedStays } from "@/server/services/stay-queries";
import { canStay } from "@/lib/stays";
import { buttonClass } from "@/components/ui/button";
import { PetActionsMenu } from "@/components/pets/pet-form-dialog";
import { PetOwnersCard } from "@/components/pets/pet-owners-card";
import { WeightChart } from "@/components/pets/weight-chart";
import { EventTimeline, type TimelineItem } from "@/components/events/event-timeline";
import { RegisterEventDialog } from "@/components/events/register-event-dialog";
import { ReminderRow, type ReminderRowData } from "@/components/reminders/reminder-row";
import { NewReminderDialog } from "@/components/reminders/new-reminder-dialog";
import { deletePetAction } from "@/server/actions/pets";
import { listPetNotifications } from "@/server/services/notify";
import { petPaymentsSummary } from "@/server/services/payments";
import { posCatalog } from "@/server/services/catalog";
import { petSales } from "@/server/services/sales";
import { SalesLinkList } from "@/components/sales/sales-link-list";
import { NewPaymentButton } from "@/components/finance/payment-dialog";
import { PAYMENT_CATEGORY_LABEL, PAYMENT_METHOD_LABEL, type PaymentCategory, type PaymentMethod } from "@/lib/constants";
import { formatARS } from "@/lib/money";
import { NotificationHistory } from "@/components/notifications/notification-history";
import { NewAppointmentButton } from "@/components/agenda/appointment-form";
import { APPT_TONE } from "@/lib/appointments";
import { APPOINTMENT_STATUS_LABEL, SEX_LABEL, SPECIES_LABEL, type AppointmentStatus, type Sex, type Species } from "@/lib/constants";
import { ageLabel } from "@/lib/age";
import { addDays, formatDate, formatDateTime, relativeDays, toDateOnly, todayDate, toDateInput } from "@/lib/dates";
import { formatWeight, fullName, whatsappLink } from "@/lib/format";
import { reminderUrgency } from "@/lib/reminders";
import { reminderMessage } from "@/lib/messages";
import { format } from "date-fns";
import { es } from "date-fns/locale";
import { PortalAccessButton } from "@/components/owners/portal-access-button";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { clinicId } = await requireStaff();
  const { id } = await params;
  const pet = await db.pet.findFirst({ where: { id, clinicId } });
  return { title: pet?.name ?? "Mascota" };
}

export default async function PetPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ hq?: string }> }) {
  const { clinicId, clinic, user } = await requireStaff();
  const { id } = await params;
  const hq = ((await searchParams).hq ?? "").trim().slice(0, 80);
  const pet = await getPetDetail(db, clinicId, id);
  if (!pet) notFound();

  const today = todayDate(clinic.timezone);
  const todayInput = toDateInput(today);

  const [staff, notifications, allTypes, allOwners, payments, transfers, catalog, sales, orders, serviceTypes, stay, reservedStays, kennels, rates, documents] = await Promise.all([
    db.staffUser.findMany({ where: { clinicId, role: { in: ["ADMIN", "VET"] } }, orderBy: { name: "asc" }, select: { id: true, name: true } }),
    listPetNotifications(db, clinicId, pet.id),
    db.eventType.findMany({ where: { clinicId, active: true }, orderBy: [{ category: "asc" }, { name: "asc" }] }),
    db.owner.findMany({ where: { clinicId }, orderBy: [{ lastName: "asc" }, { firstName: "asc" }] }),
    petPaymentsSummary(db, clinicId, pet.id, 5),
    listPetTransfers(db, clinicId, pet.id),
    posCatalog(db, clinicId),
    petSales(db, clinicId, pet.id, 5),
    db.sale.findMany({ where: { clinicId, eventId: { in: pet.events.map((e) => e.id) }, status: { in: ["OPEN", "COMPLETED"] } }, orderBy: { createdAt: "asc" }, select: { id: true, eventId: true, number: true, status: true, totalCents: true } }),
    listServiceTypes(db, clinicId, { onlyActive: true }),
    petCurrentStay(db, clinicId, pet.id),
    petReservedStays(db, clinicId, pet.id),
    db.kennel.findMany({ where: { clinicId, active: true }, orderBy: [{ sortOrder: "asc" }, { name: "asc" }], include: { stays: { where: { status: "ACTIVE" }, select: { pet: { select: { name: true } } } } } }),
    db.product.findMany({ where: { clinicId, kind: "SERVICE", active: true, priceMode: "FIXED" }, orderBy: { name: "asc" }, select: { id: true, name: true, priceCents: true } }),
    listPetDocuments(db, clinicId, pet.id),
  ]);
  const orderByEvent = new Map(orders.map((o) => [o.eventId, { saleId: o.id, number: o.number, status: o.status, totalCents: o.totalCents }]));
  const types = allTypes.filter((t) => !t.species || t.species.split(",").includes(pet.species));
  const linked = new Set(pet.owners.map((o) => o.ownerId));
  const candidates = allOwners.filter((o) => !linked.has(o.id)).map((o) => ({ value: o.id, label: fullName(o), hint: o.dni ? `DNI ${o.dni}` : undefined }));

  const documentContext = { petId: pet.id, petName: pet.name, today: todayInput, staff, currentStaffId: user.id, owners: pet.owners.map((o) => ({ id: o.ownerId, name: fullName(o.owner) })) };

  const primary = pet.owners[0]?.owner;
  const age = ageLabel(pet.birthDate, today);
  const lastWeight = pet.weights[pet.weights.length - 1];

  const allTimeline: TimelineItem[] = pet.events.map((e) => ({
    id: e.id,
    typeName: e.eventType.name,
    category: e.eventType.category,
    color: e.eventType.color,
    dateLabel: formatDate(e.date),
    day: format(e.date, "d"),
    monthLabel: format(e.date, "MMM", { locale: es }).replace(".", ""),
    year: e.date.getUTCFullYear(),
    relative: relativeDays(e.date, today),
    notes: e.notes,
    batch: e.batch,
    weightLabel: e.weightKg != null ? formatWeight(e.weightKg) : null,
    staffName: e.staffUser?.name ?? null,
    attachments: e.attachments.map((a) => ({ id: a.id, kind: a.kind, fileName: a.fileName, sizeLabel: formatBytes(a.sizeBytes) })),
    order: orderByEvent.get(e.id) ?? null,
  }));
  const timeline = hq
    ? allTimeline.filter((e) => eventMatches({ typeName: e.typeName, notes: e.notes, batch: e.batch, staffName: e.staffName, attachmentNames: (e.attachments ?? []).map((a) => a.fileName) }, hq))
    : allTimeline;

  const open = pet.reminders.filter((r) => r.status === "PENDING" || r.status === "NOTIFIED");
  const closed = pet.reminders.filter((r) => r.status === "DONE" || r.status === "CANCELLED");
  const suggestedTypeId = [...open]
    .sort((a, b) => a.dueDate.getTime() - b.dueDate.getTime())
    .find((r) => r.eventTypeId && types.some((t) => t.id === r.eventTypeId))?.eventTypeId ?? undefined;
  const rows: ReminderRowData[] = open.map((r) => {
    const urgency = reminderUrgency(r.dueDate, today, clinic.reminderLeadDays);
    const msg = reminderMessage({ ownerFirstName: primary?.firstName, clinicName: clinic.name, petName: pet.name, title: r.title, dueDate: r.dueDate, overdue: urgency === "OVERDUE" });
    return {
      id: r.id, petId: pet.id, petName: pet.name, title: r.title, dueInput: toDateInput(r.dueDate), dueLabel: formatDate(r.dueDate),
      relative: relativeDays(r.dueDate, today), urgency, status: r.status as "PENDING" | "NOTIFIED", notes: r.notes,
      ownerId: primary?.id ?? null, ownerName: primary ? fullName(primary) : null, waHref: whatsappLink(primary?.phone, msg), message: msg,
    };
  });
  const urgentRows = rows.filter((r) => r.urgency !== "FUTURE");
  const scheduledRows = rows.filter((r) => r.urgency === "FUTURE");
  const reminderSummary = [
    urgentRows.length ? `${urgentRows.length} ${urgentRows.length === 1 ? "urgente" : "urgentes"}` : null,
    scheduledRows.length ? `${scheduledRows.length} ${scheduledRows.length === 1 ? "programado" : "programados"}` : null,
  ].filter(Boolean).join(" · ");

  const weightPoints = pet.weights.map((w) => ({ date: w.date.toISOString(), label: formatDate(w.date), kg: w.weightKg, note: w.note }));
  const upcoming = pet.appointments.filter((a) => a.startsAt >= new Date() && a.status !== "CANCELLED").reverse();
  const past = pet.appointments.filter((a) => !upcoming.includes(a)).slice(0, 4);
  const appts = [...upcoming, ...past];

  const generalMsg = `Hola${primary ? ` ${primary.firstName}` : ""}, te escribimos de ${clinic.name} por ${pet.name}.`;
  const waGeneral = whatsappLink(primary?.phone, generalMsg);

  const facts = [
    { label: "Edad", value: age ?? "—" },
    { label: "Peso", value: lastWeight ? formatWeight(lastWeight.weightKg) : "—" },
    { label: "Nació", value: pet.birthDate ? formatDate(pet.birthDate) : "—" },
    { label: pet.microchip ? "Microchip" : "Pelaje", value: pet.microchip || pet.color || "—" },
  ];

  return (
    <>
      <Link href="/panel/mascotas" className="pill-white mb-4 inline-flex h-9 items-center gap-1 rounded-full pl-2.5 pr-3.5 text-[13px] font-medium text-ink-2 transition-[background-color,color,transform] duration-150 hover:bg-white hover:text-ink active:scale-[0.97] max-sm:h-10">
        <ChevronLeft className="size-4" strokeWidth={1.75} aria-hidden /> Mascotas
      </Link>

      {/* Cabecera en un panel de vidrio: foto grande, nombre display, datos y acciones */}
      <div className="glass rise mb-3 rounded-[28px] sm:mb-4">
        <header className="flex flex-col gap-5 p-4 sm:flex-row sm:gap-7 sm:p-6">
          <PetPhotoMenu petId={pet.id} species={pet.species} photoUrl={pet.photoUrl} name={pet.name} size="hero" className="border border-edge !rounded-[22px] sm:!size-56" />
          <div className="flex min-w-0 flex-1 flex-col text-ink">
            <div className="flex flex-wrap items-center gap-1.5">
              <Badge tone="neutral" className="border border-edge bg-white/70 py-1 text-ink">{SPECIES_LABEL[pet.species as Species]}{pet.breed && ` · ${pet.breed}`}</Badge>
              <Badge tone="neutral" className="border border-edge bg-white/70 py-1 text-ink">
                {pet.sex === "FEMALE" ? <Venus className="size-3.5" strokeWidth={1.75} aria-hidden /> : <Mars className="size-3.5" strokeWidth={1.75} aria-hidden />}
                {SEX_LABEL[pet.sex as Sex]}
                {pet.neutered && (pet.sex === "FEMALE" ? " · Castrada" : " · Castrado")}
              </Badge>
              {pet.adopted && (
                <Badge tone="brand" className="border border-edge py-1">
                  <HeartHandshake className="size-3.5" strokeWidth={1.75} aria-hidden /> {pet.sex === "FEMALE" ? "Adoptada" : "Adoptado"}{pet.adoptedAt && ` el ${formatDate(pet.adoptedAt)}`}
                </Badge>
              )}
              {pet.deceased && <Badge tone="neutral" className="border border-edge bg-white/70 py-1 text-ink">En el recuerdo</Badge>}
            </div>
            <h1 className="mt-3 break-words text-[48px] leading-[0.95] sm:text-[64px]">{pet.name}</h1>
            {primary && (
              <p className="mt-2.5 text-[15px] text-ink-2">
                De{" "}
                <Link href={`/panel/duenos/${primary.id}`} className="font-semibold text-ink underline decoration-ink/25 underline-offset-4 transition-colors hover:decoration-ink">
                  {fullName(primary)}
                </Link>
                {pet.owners.length > 1 && ` y ${pet.owners.length - 1} más`}
              </p>
            )}
            <dl className="mt-5 grid grid-cols-2 gap-x-6 gap-y-4 border-t border-line pt-4 sm:mt-auto sm:pt-5 xl:grid-cols-[repeat(4,minmax(0,auto))] xl:justify-between">
              {facts.map((f) => (
                <div key={f.label} className="min-w-0">
                  <dt className="text-[12px] font-medium text-ink-3">{f.label}</dt>
                  <dd className="tnum mt-1.5 break-words text-[22px] leading-[1.1] tracking-[-0.03em] sm:text-[28px] sm:leading-[1.05]">{f.value}</dd>
                </div>
              ))}
            </dl>
          </div>
        </header>

        {/* Acciones */}
        <div className="flex flex-wrap items-center gap-2 border-t border-line px-4 py-3 sm:px-6 sm:py-4">
          {!pet.deceased && (
            <RegisterEventDialog petId={pet.id} petName={pet.name} types={types.map((t) => ({ id: t.id, name: t.name, category: t.category, repeatEveryDays: t.repeatEveryDays }))} today={todayInput} defaultTypeId={suggestedTypeId} openFromQuery catalog={catalog} />
          )}
          {!pet.deceased && <NewAppointmentButton size="md" pet={{ id: pet.id, name: pet.name, species: pet.species, photoUrl: pet.photoUrl }} staff={staff} serviceTypes={serviceTypes.map((t) => ({ id: t.id, name: t.name, area: t.area, color: t.color, durationMin: t.defaultDurationMin }))} currentStaffId={user.id} today={todayInput} />}
          {!pet.deceased && !stay && (
            <>
              {canStay(user.role, "HOSPITALIZATION", "admit") && (
                <AdmitButton kind="HOSPITALIZATION" fixedPet={{ id: pet.id, name: pet.name, species: pet.species, photoUrl: pet.photoUrl }} kennels={kennels.map((k) => ({ id: k.id, name: k.name, area: k.area, size: k.size, occupiedBy: k.stays[0]?.pet.name ?? null }))} staff={staff} rates={rates} currentStaffId={user.id} todayInput={todayInput} tomorrowInput={toDateInput(addDays(today, 1))} />
              )}
              <AdmitButton kind="BOARDING" fixedPet={{ id: pet.id, name: pet.name, species: pet.species, photoUrl: pet.photoUrl }} kennels={kennels.map((k) => ({ id: k.id, name: k.name, area: k.area, size: k.size, occupiedBy: k.stays[0]?.pet.name ?? null }))} staff={staff} rates={rates} currentStaffId={user.id} todayInput={todayInput} tomorrowInput={toDateInput(addDays(today, 1))} />
            </>
          )}
          <NewPaymentButton
            variant="money"
            label="Registrar cobro"
            today={todayInput}
            defaults={{
              category: "CONSULTATION",
              client: { key: `p:${pet.id}`, kind: "pet", petId: pet.id, ownerId: primary?.id ?? null, label: pet.name, hint: primary ? fullName(primary) : undefined, species: pet.species, photoUrl: pet.photoUrl },
            }}
          />
          {waGeneral && (
            <a href={waGeneral} target="_blank" rel="noopener noreferrer" className={buttonClass("whatsapp", "md")}>
              <MessageCircle className="size-4" strokeWidth={1.75} aria-hidden /> Avisar por WhatsApp
            </a>
          )}
          {primary && <PortalAccessButton ownerId={primary.id} ownerFirstName={primary.firstName} phone={primary.phone} clinicName={clinic.name} variant="soft" />}
          <PetDocumentsMenu ctx={documentContext} canPrescribe={can(user.role, "prescribe")} />
          <PetActionsMenu
            pet={{ id: pet.id, name: pet.name, species: pet.species, breed: pet.breed, sex: pet.sex, birthDate: pet.birthDate ? toDateInput(pet.birthDate) : null, neutered: pet.neutered, deceased: pet.deceased, adopted: pet.adopted, adoptedAt: pet.adoptedAt ? toDateInput(pet.adoptedAt) : null, color: pet.color, microchip: pet.microchip, notes: pet.notes, photoUrl: pet.photoUrl }}
            canDelete={can(user.role, "delete")}
            deleteAction={deletePetAction.bind(null, pet.id)}
          />
        </div>
      </div>

      {stay && (
        <Link href={`/panel/internacion/${stay.id}`} className="glass rise mb-3 flex flex-wrap items-center gap-x-3 gap-y-1.5 rounded-card px-4 py-3 transition-colors duration-150 hover:bg-white/80 sm:mb-4 sm:px-5">
          <span className="grid size-9 shrink-0 place-items-center rounded-full bg-info-soft text-info-ink"><BedDouble className="size-[18px]" strokeWidth={1.75} aria-hidden /></span>
          <span className="font-semibold">{stay.kind === "HOSPITALIZATION" ? `${pet.name} está internado` : `${pet.name} está en la guardería`}</span>
          <span className="tnum text-sm text-ink-2">desde el {formatDate(stay.admittedAt)}{stay.kennel ? ` · ${stay.kennel.name}` : ""}{stay.expectedDischargeAt ? ` · sale el ${formatDate(stay.expectedDischargeAt)}` : ""}</span>
          <span className="ml-auto inline-flex items-center gap-1 text-sm font-semibold text-ink">Ver estadía <ChevronRight className="size-4" strokeWidth={1.75} aria-hidden /></span>
        </Link>
      )}
      {reservedStays.length > 0 && !stay && (
        <Link href={`/panel/internacion/${reservedStays[0].id}`} className="glass rise mb-3 flex flex-wrap items-center gap-x-3 gap-y-1.5 rounded-card px-4 py-3 transition-colors duration-150 hover:bg-white/80 sm:mb-4 sm:px-5">
          <span className="grid size-9 shrink-0 place-items-center rounded-full bg-brand-100 text-brand-800"><Bone className="size-[18px]" strokeWidth={1.75} aria-hidden /></span>
          <span className="font-semibold">Reserva de guardería</span>
          <span className="tnum text-sm text-ink-2">ingresa el {formatDate(reservedStays[0].admittedAt)}</span>
          <ChevronRight className="ml-auto size-4 text-ink-2" strokeWidth={1.75} aria-hidden />
        </Link>
      )}

      {pet.notes && (
        <p className="mb-3 flex gap-2.5 rounded-card border border-edge bg-warn-soft px-4 py-3 text-sm text-warn-ink sm:mb-4 sm:px-5">
          <ScrollText className="mt-0.5 size-4 shrink-0" strokeWidth={1.75} aria-hidden /> {pet.notes}
        </p>
      )}

      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-3 sm:gap-4 lg:grid-cols-[minmax(0,1fr)_380px]">
        {/* Columna principal: la historia clínica y lo que se le cobró */}
        <div className="min-w-0 space-y-3 sm:space-y-4">
          <Section
            className="glass rise rounded-card p-5 sm:p-6"
            title="Línea de tiempo"
            description={`${allTimeline.length} ${allTimeline.length === 1 ? "evento" : "eventos"} en el historial`}
          >
            {allTimeline.length > 0 && (
              <div className="mb-6">
                <SearchInput param="hq" size="sm" placeholder="Buscar en la historia clínica: notas, estudios, adjuntos…" />
                {hq && (
                  <p role="status" className="mt-2.5 text-[13px] text-ink-2">
                    <span className="tnum font-semibold">{timeline.length}</span> {timeline.length === 1 ? "atención contiene" : "atenciones contienen"} <span className="font-semibold">“{hq}”</span>
                  </p>
                )}
              </div>
            )}
            {allTimeline.length === 0 ? (
              <p className="flex items-center gap-3 rounded-control bg-sunken px-4 py-5 text-sm text-ink-2">
                <History className="size-5 shrink-0 text-ink-3" strokeWidth={1.75} aria-hidden /> Registrá la primera vacuna o consulta de {pet.name} y arranca su historia.
              </p>
            ) : timeline.length === 0 ? (
              <p className="flex items-center gap-3 rounded-control bg-sunken px-4 py-5 text-sm text-ink-2">
                <SearchX className="size-5 shrink-0 text-ink-3" strokeWidth={1.75} aria-hidden /> Ninguna atención de {pet.name} contiene “{hq}”. Probá con otra palabra o con menos letras.
              </p>
            ) : (
              <EventTimeline items={timeline} staff={{ canDelete: can(user.role, "delete"), catalog }} highlight={hq || undefined} />
            )}
          </Section>

          <Section
            className="glass rise rounded-card p-5 sm:p-6"
            title="Cobros"
            description={payments.count ? `${payments.count === 1 ? "1 cobro" : `${payments.count} cobros`} · ${formatARS(payments.totalCents)} en total` : undefined}
          >
            {payments.items.length === 0 ? (
              <p className="flex items-center gap-3 rounded-control bg-sunken px-4 py-4 text-sm text-ink-2">
                <Wallet className="size-5 shrink-0 text-ink-3" strokeWidth={1.75} aria-hidden /> Sin cobros registrados para {pet.name}.
              </p>
            ) : (
              <ul className="divide-y divide-line">
                {payments.items.map((x) => (
                  <li key={x.id} className="flex items-center justify-between gap-3 py-3">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold">{x.description || PAYMENT_CATEGORY_LABEL[x.category as PaymentCategory] || "Cobro"}</p>
                      <p className="tnum text-[13px] text-ink-3">{formatDateTime(x.paidAt, clinic.timezone)} hs · {PAYMENT_METHOD_LABEL[x.method as PaymentMethod] ?? x.method}</p>
                    </div>
                    <p className="tnum shrink-0 text-[15px] font-semibold">{formatARS(x.amountCents)}</p>
                  </li>
                ))}
              </ul>
            )}
          </Section>

          <Section
            className="glass rise rounded-card p-5 sm:p-6"
            title="Ventas"
            action={<Link href={`/panel/ventas/nueva?cliente=p:${pet.id}`} className={buttonClass("secondary", "sm")}><ShoppingCart className="size-3.5" strokeWidth={1.75} aria-hidden /> Vender</Link>}
          >
            <SalesLinkList sales={sales} emptyText={`Sin ventas de ${pet.name}. Lo que se cobre en el mostrador o desde una atención aparece acá.`} />
          </Section>
        </div>

        <div className="space-y-3 sm:space-y-4">
          <PetDocumentsSection
            rows={documents.map((d) => ({ id: d.id, kind: d.kind as PetDocumentKind, title: d.title, dateLabel: formatDate(d.date), staffName: d.staffName }))}
            ctx={documentContext}
            canPrescribe={can(user.role, "prescribe")}
            canDelete={can(user.role, "delete")}
          />
          <Section className="glass rise rounded-card p-5 sm:p-6" title="Recordatorios" description={reminderSummary || undefined} action={<NewReminderDialog petId={pet.id} petName={pet.name} today={todayInput} />}>
            {rows.length === 0 ? (
              <p className="flex items-center gap-3 rounded-control bg-sunken px-4 py-4 text-sm text-ink-2">
                <BellRing className="size-5 shrink-0 text-ink-3" strokeWidth={1.75} aria-hidden /> Todo al día. Al registrar una vacuna, la próxima se agenda sola.
              </p>
            ) : (
              <>
                {urgentRows.length > 0 ? (
                  <ul className="divide-y divide-line">{urgentRows.map((r) => <ReminderRow key={r.id} r={r} today={todayInput} showPet={false} />)}</ul>
                ) : (
                  <p className="rounded-control bg-ok-soft px-3.5 py-2.5 text-sm text-ok-ink">Nada urgente: lo próximo está programado más adelante.</p>
                )}
                {scheduledRows.length > 0 && (
                  <>
                    <p className="mb-1 mt-4 text-[13px] font-semibold text-ink-2">Programados <span className="tnum font-medium text-ink-3">{scheduledRows.length}</span></p>
                    <ul className="divide-y divide-line">{scheduledRows.map((r) => <ReminderRow key={r.id} r={r} today={todayInput} showPet={false} />)}</ul>
                  </>
                )}
              </>
            )}
            {closed.length > 0 && (
              <details className="group mt-3">
                <summary className="flex cursor-pointer list-none items-center gap-2 py-1 text-[13px] font-medium text-ink-3 transition-colors hover:text-ink [&::-webkit-details-marker]:hidden">
                  <History className="size-3.5" strokeWidth={1.75} aria-hidden /> Historial de recordatorios ({closed.length})
                </summary>
                <ul className="mt-2 space-y-1.5">
                  {closed.slice(-8).reverse().map((r) => (
                    <li key={r.id} className="flex items-center justify-between gap-3 text-[13px] text-ink-3">
                      <span className="truncate">{r.title} · <span className="tnum">{formatDate(r.dueDate)}</span></span>
                      <Badge tone={r.status === "DONE" ? "ok" : "neutral"}>{r.status === "DONE" ? "Cumplido" : "Cancelado"}</Badge>
                    </li>
                  ))}
                </ul>
              </details>
            )}
          </Section>

          <Section
            className="glass rise rounded-card p-5 sm:p-6"
            title="Peso"
          >
            {weightPoints.length === 0 ? (
              <p className="flex items-center gap-3 rounded-control bg-sunken px-4 py-4 text-sm text-ink-2">
                <Scale className="size-5 shrink-0 text-ink-3" strokeWidth={1.75} aria-hidden /> Al registrar un evento con peso, acá aparece la curva.
              </p>
            ) : (
              <WeightChart points={weightPoints} />
            )}
          </Section>

          <Section className="glass rise rounded-card p-5 sm:p-6" title="Dueños">
            <PetOwnersCard
              petId={pet.id}
              petName={pet.name}
              owners={pet.owners.map((o) => ({ id: o.ownerId, name: fullName(o.owner), phone: o.owner.phone, isPrimary: o.isPrimary }))}
              candidates={candidates}
              transferCandidates={allOwners.filter((o) => o.id !== primary?.id).map((o) => ({ value: o.id, label: fullName(o), hint: o.dni ? `DNI ${o.dni}` : undefined }))}
              transfers={transfers.map((t) => ({
                id: t.id,
                dateLabel: formatDate(toDateOnly(t.createdAt, clinic.timezone)),
                from: t.fromOwner ? fullName(t.fromOwner) : null,
                to: fullName(t.toOwner),
                kept: t.keptPrevious,
                note: t.note,
              }))}
            />
          </Section>

          <Section className="glass rise rounded-card p-5 sm:p-6" title="Turnos">
            {appts.length === 0 ? (
              <p className="flex items-center gap-3 rounded-control bg-sunken px-4 py-4 text-sm text-ink-2">
                <CalendarDays className="size-5 shrink-0 text-ink-3" strokeWidth={1.75} aria-hidden /> Sin turnos. Los de {pet.name} van a aparecer acá.
              </p>
            ) : (
              <ul className="divide-y divide-line">
                {appts.map((a) => (
                  <li key={a.id} className="flex items-center justify-between gap-3 py-3">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold">{a.reason}</p>
                      <p className="tnum text-[13px] text-ink-3">{formatDateTime(a.startsAt, clinic.timezone)} hs</p>
                    </div>
                    <Badge tone={APPT_TONE[a.status as AppointmentStatus]}>{APPOINTMENT_STATUS_LABEL[a.status as AppointmentStatus]}</Badge>
                  </li>
                ))}
              </ul>
            )}
          </Section>


          <Section className="glass rise rounded-card p-5 sm:p-6" title="Avisos enviados" description="Lo que ya se le comunicó a la familia.">
            <div className="-mt-2">
              <NotificationHistory
                emptyText={`Cuando avises por WhatsApp o email algo de ${pet.name}, queda registrado acá.`}
                items={notifications.map((n) => ({
                  id: n.id,
                  channel: n.channel,
                  status: n.status,
                  body: n.body,
                  dateLabel: formatDateTime(n.sentAt, clinic.timezone),
                  context: n.reminder ? n.reminder.title : n.appointment ? `Turno: ${n.appointment.reason}` : null,
                }))}
              />
            </div>
          </Section>
        </div>
      </div>
    </>
  );
}

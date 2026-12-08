import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Building2, ShoppingCart, ChevronLeft, FileText, Wallet, IdCard, Mail, MapPin, MapPinned, MessageCircle, Phone, Stethoscope } from "lucide-react";
import { requireStaff } from "@/server/auth/staff";
import { can } from "@/server/auth/permissions";
import { db } from "@/server/db";
import { getOwner, listLocalities, listSegments } from "@/server/services/owners";
import { SegmentTag } from "@/components/owners/segment-tag";
import { getHealthPlan } from "@/server/services/onboarding";
import { PersonAvatar } from "@/components/ui/avatar";
import { Section } from "@/components/ui/section";
import { buttonClass } from "@/components/ui/button";
import { PetCard } from "@/components/pets/pet-card";
import { NewPetLauncher } from "@/components/pets/pet-onboarding";
import { EditOwnerButton } from "@/components/owners/owner-form-dialog";
import { DeleteButton } from "@/components/ui/delete-button";
import { CopyButton } from "@/components/ui/copy-button";
import { PortalAccessButton } from "@/components/owners/portal-access-button";
import { deleteOwnerAction } from "@/server/actions/owners";
import { listOwnerNotifications } from "@/server/services/notify";
import { ownerPaymentsTotal } from "@/server/services/payments";
import { ownerSales } from "@/server/services/sales";
import { ownerBalance } from "@/server/services/accounts";
import { PayAccountButton } from "@/components/caja/pay-account-button";
import { SalesLinkList } from "@/components/sales/sales-link-list";
import { NewPaymentButton } from "@/components/finance/payment-dialog";
import { formatARS } from "@/lib/money";
import { NotificationHistory } from "@/components/notifications/notification-history";
import { fullName, whatsappLink } from "@/lib/format";
import { formatDateTime, todayDate, toDateInput } from "@/lib/dates";
import { reminderUrgency } from "@/lib/reminders";
import { ILLUSTRATIONS } from "@/lib/assets";
import { EmptyState } from "@/components/ui/empty-state";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { clinicId } = await requireStaff();
  const { id } = await params;
  const o = await db.owner.findFirst({ where: { id, clinicId } });
  return { title: o ? fullName(o) : "Dueño" };
}

export default async function OwnerPage({ params }: { params: Promise<{ id: string }> }) {
  const { clinicId, clinic, user } = await requireStaff();
  const { id } = await params;
  const owner = await getOwner(db, clinicId, id);
  if (!owner) notFound();
  const today = todayDate(clinic.timezone);
  const name = fullName(owner);
  const [notifications, plan, spent, segments, sales, debt, localities] = await Promise.all([listOwnerNotifications(db, clinicId, owner.id), getHealthPlan(db, clinicId), ownerPaymentsTotal(db, clinicId, owner.id), listSegments(db, clinicId), ownerSales(db, clinicId, owner.id, 5), ownerBalance(db, clinicId, owner.id), listLocalities(db, clinicId)]);
  const wa = whatsappLink(owner.phone, `Hola ${owner.firstName}, te escribimos de ${clinic.name}.`);

  const contact = [
    { icon: Phone, label: "Teléfono", value: owner.phone },
    { icon: Mail, label: "Email", value: owner.email },
    { icon: IdCard, label: "DNI", value: owner.dni },
    { icon: MapPin, label: "Dirección", value: owner.address },
    { icon: MapPinned, label: "Barrio o localidad", value: owner.locality },
  ];

  const referral = [
    { icon: Stethoscope, label: "Profesional", value: owner.referredByName },
    { icon: Building2, label: "Clínica", value: owner.referredByClinic },
    { icon: Phone, label: "Teléfono", value: owner.referredByPhone },
    { icon: Mail, label: "Email", value: owner.referredByEmail },
  ];
  const hasReferral = referral.some((r) => r.value);

  const addPet = (
    <NewPetLauncher
      plan={plan}
      today={toDateInput(today)}
      initialOwner={{ id: owner.id, name, phone: owner.phone }}
      label="Agregar mascota"
    />
  );

  return (
    <>
      <Link href="/panel/duenos" className="pill-white mb-4 inline-flex h-9 items-center gap-1 rounded-full pl-2.5 pr-3.5 text-[13px] font-medium text-ink-2 transition-[background-color,color,transform] duration-150 hover:bg-white hover:text-ink active:scale-[0.97] max-sm:h-10">
        <ChevronLeft className="size-4" strokeWidth={1.75} aria-hidden /> Dueños
      </Link>

      <header className="glass rise mb-3 flex flex-wrap items-center justify-between gap-5 rounded-[28px] p-4 sm:mb-4 sm:p-6">
        <div className="flex min-w-0 items-center gap-4 sm:gap-5">
          <PersonAvatar name={name} size="lg" className="border border-edge !size-16 !text-xl sm:!size-20 sm:!text-2xl" />
          <div className="min-w-0">
            <h1 className="break-words text-[36px] leading-[0.95] sm:text-[52px]">{name}</h1>
            <p className="mt-2 text-sm text-ink-2">Cliente de {clinic.name}</p>
            {owner.segments.length > 0 && (
              <ul className="mt-3 flex flex-wrap gap-1.5" aria-label="Segmentos">
                {owner.segments.map(({ segment }) => <li key={segment.id}><SegmentTag name={segment.name} color={segment.color} /></li>)}
              </ul>
            )}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          {wa && (
            <a href={wa} target="_blank" rel="noopener noreferrer" className={buttonClass("whatsapp", "md")}>
              <MessageCircle className="size-4" strokeWidth={1.75} aria-hidden /> WhatsApp
            </a>
          )}
          <PortalAccessButton ownerId={owner.id} ownerFirstName={owner.firstName} phone={owner.phone} clinicName={clinic.name} variant="soft" />
          <NewPaymentButton
            variant="money"
            today={toDateInput(today)}
            defaults={{ client: { key: `o:${owner.id}`, kind: "owner", petId: null, ownerId: owner.id, label: name } }}
          />
          <EditOwnerButton owner={{ id: owner.id, firstName: owner.firstName, lastName: owner.lastName, dni: owner.dni, email: owner.email, phone: owner.phone, address: owner.address, locality: owner.locality, notes: owner.notes, referredByName: owner.referredByName, referredByClinic: owner.referredByClinic, referredByPhone: owner.referredByPhone, referredByEmail: owner.referredByEmail, segmentIds: owner.segments.map((s) => s.segmentId) }} segments={segments} localities={localities} />
          {can(user.role, "delete") && (
            <DeleteButton
              action={deleteOwnerAction.bind(null, owner.id)}
              redirectTo="/panel/duenos"
              title={`¿Eliminar a ${name}?`}
              description="Se borra su ficha de contacto. Las mascotas que tenga como único dueño también se eliminan, con todo su historial. No se puede deshacer."
              successMessage={`${name} fue eliminado`}
            />
          )}
        </div>
      </header>

      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-3 sm:gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-w-0 space-y-3 sm:space-y-4">
          <Section className="glass rise rounded-card p-5 sm:p-6" title="Mascotas" description={owner.pets.length ? `${owner.pets.length} en la familia` : undefined} action={owner.pets.length > 0 ? addPet : undefined}>
            {owner.pets.length === 0 ? (
              <EmptyState
                illustration={ILLUSTRATIONS.emptyPets}
                title="Sin mascotas todavía"
                description={`Agregá a la primera mascota de ${owner.firstName}.`}
                action={addPet}
                className="py-8"
              />
            ) : (
              <div className="grid grid-cols-2 gap-3 sm:gap-4">
                {owner.pets.map(({ pet }, i) => {
                  const next = pet.reminders[0];
                  return (
                    <PetCard
                      key={pet.id}
                      index={i}
                      pet={pet}
                      next={next ? { title: next.title, dueDate: next.dueDate, urgency: reminderUrgency(next.dueDate, today, clinic.reminderLeadDays) } : null}
                      today={today}
                    />
                  );
                })}
              </div>
            )}
          </Section>

          <Section
            className="glass rise rounded-card p-5 sm:p-6"
            title="Ventas"
            action={<Link href={`/panel/ventas/nueva?cliente=o:${owner.id}`} className={buttonClass("secondary", "sm")}><ShoppingCart className="size-3.5" strokeWidth={1.75} aria-hidden /> Vender</Link>}
          >
            <SalesLinkList sales={sales} emptyText={`Todavía no hay ventas a nombre de ${owner.firstName}.`} />
          </Section>
        </div>

        <div className="space-y-3 sm:space-y-4">
          <Section className="glass rise rounded-card p-5 sm:p-6" title="Contacto">
            <dl className="space-y-3.5">
              {contact.map(({ icon: Icon, label, value }) => (
                <div key={label} className="flex items-start gap-3">
                  <Icon className="mt-0.5 size-4 shrink-0 text-ink-3" strokeWidth={1.75} aria-hidden />
                  <div className="min-w-0">
                    <dt className="text-xs text-ink-3">{label}</dt>
                    <dd className="tnum break-words text-[15px]">{value || <span className="text-ink-3">Sin cargar</span>}</dd>
                  </div>
                </div>
              ))}
            </dl>
            {owner.notes && (
              <div className="mt-5 flex gap-3 rounded-control bg-warn-soft p-3.5 text-sm text-warn-ink">
                <FileText className="mt-0.5 size-4 shrink-0" aria-hidden strokeWidth={1.75} />
                <p>{owner.notes}</p>
              </div>
            )}
          </Section>

          {hasReferral && (
            <Section className="glass rise rounded-card p-5 sm:p-6" title="Derivado por">
              <dl className="space-y-3.5">
                {referral.map(({ icon: Icon, label, value }) => value && (
                  <div key={label} className="flex items-start gap-3">
                    <Icon className="mt-0.5 size-4 shrink-0 text-ink-3" strokeWidth={1.75} aria-hidden />
                    <div className="min-w-0">
                      <dt className="text-xs text-ink-3">{label}</dt>
                      <dd className="tnum break-words text-[15px]">{value}</dd>
                    </div>
                  </div>
                ))}
              </dl>
            </Section>
          )}

          <Section className="glass rise rounded-card p-5 sm:p-6" title="Cuenta corriente">
            {debt > 0 ? (
              <>
                <p className="display-num text-[40px] text-danger-ink">{formatARS(debt)}</p>
                <p className="mt-2 text-[13px] text-ink-2">Es lo que {owner.firstName} debe de ventas a cuenta.</p>
                <div className="mt-3 flex flex-wrap items-center gap-3">
                  <PayAccountButton kind="owner" targetId={owner.id} balanceCents={debt} name={name} size="sm" variant="money" />
                  <Link href={`/panel/caja/cuentas/clientes/${owner.id}`} className="text-[13px] font-medium text-ink-2 underline decoration-line-strong underline-offset-4 hover:text-ink">Ver cuenta corriente</Link>
                </div>
              </>
            ) : (
              <p className="flex items-center gap-3 rounded-control bg-sunken px-4 py-4 text-sm text-ink-2">
                <Wallet className="size-5 shrink-0 text-ink-3" strokeWidth={1.75} aria-hidden /> Está al día: no debe nada.{" "}
                <Link href={`/panel/caja/cuentas/clientes/${owner.id}`} className="font-medium underline decoration-line-strong underline-offset-4 hover:text-ink">Ver historial</Link>
              </p>
            )}
          </Section>

          <Section className="glass rise rounded-card p-5 sm:p-6" title="Cobros">
            {spent.count === 0 ? (
              <p className="flex items-center gap-3 rounded-control bg-sunken px-4 py-4 text-sm text-ink-2">
                <Wallet className="size-5 shrink-0 text-ink-3" strokeWidth={1.75} aria-hidden /> Todavía no hay cobros a nombre de {owner.firstName}.
              </p>
            ) : (
              <>
                <p className="display-num text-[40px]">{formatARS(spent.totalCents)}</p>
                <p className="mt-2 text-[13px] text-ink-2">{spent.count === 1 ? "1 cobro" : `${spent.count} cobros`} en total</p>
                <Link href={`/panel/cobros?periodo=6months&q=${encodeURIComponent(owner.lastName)}`} className="mt-3 inline-block text-[13px] font-medium text-ink-2 underline decoration-line-strong underline-offset-4 hover:text-ink">
                  Ver movimientos
                </Link>
              </>
            )}
          </Section>

          <Section className="glass rise rounded-card p-5 sm:p-6" title="Portal del dueño">
            <p className="text-[13px] leading-relaxed text-ink-2">
              Ve las vacunas, los turnos y el historial de sus mascotas desde el celular. Con <strong className="font-semibold text-ink">Acceso al portal</strong> le mandás su enlace personal por WhatsApp o le mostrás el QR: entra sin email ni contraseña.
            </p>
            <p className="mt-4 text-[12.5px] text-ink-3">{owner.email ? "También puede pedir el acceso con su email en:" : "Dirección del portal de la clínica:"}</p>
            <div className="mt-1.5 flex items-center gap-2">
              <code className="min-w-0 flex-1 truncate rounded-control bg-sunken px-3 py-2 font-mono text-xs text-ink-2">/c/{clinic.slug}</code>
              <CopyButton value={`/c/${clinic.slug}`} what="Enlace del portal" />
            </div>
          </Section>

          <Section className="glass rise rounded-card p-5 sm:p-6" title="Avisos enviados" description="Recordatorios y turnos que ya se le comunicaron.">
            <div className="-mt-2">
              <NotificationHistory
                emptyText={`Cuando le avises algo a ${owner.firstName} por WhatsApp o email, queda registrado acá.`}
                items={notifications.map((n) => {
                  const pet = n.reminder?.pet ?? n.appointment?.pet;
                  return {
                    id: n.id,
                    channel: n.channel,
                    status: n.status,
                    body: n.body,
                    dateLabel: formatDateTime(n.sentAt, clinic.timezone),
                    context: n.reminder ? `${n.reminder.title}${pet ? ` de ${pet.name}` : ""}` : n.appointment ? `Turno${pet ? ` de ${pet.name}` : ""}` : null,
                  };
                })}
              />
            </div>
          </Section>
        </div>
      </div>
    </>
  );
}

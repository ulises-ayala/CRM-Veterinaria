import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft, FileText, IdCard, Mail, MapPin, PawPrint, Phone } from "lucide-react";
import { requireStaff } from "@/server/auth/staff";
import { can } from "@/server/auth/permissions";
import { db } from "@/server/db";
import { getOwner } from "@/server/services/owners";
import { Card, CardHeader } from "@/components/ui/card";
import { PersonAvatar } from "@/components/ui/avatar";
import { EmptyState } from "@/components/ui/empty-state";
import { PetCard } from "@/components/pets/pet-card";
import { PetFormDialog } from "@/components/pets/pet-form-dialog";
import { EditOwnerButton } from "@/components/owners/owner-form-dialog";
import { DeleteButton } from "@/components/ui/delete-button";
import { CopyButton } from "@/components/ui/copy-button";
import { deleteOwnerAction } from "@/server/actions/owners";
import { listOwnerNotifications } from "@/server/services/notify";
import { NotificationHistory } from "@/components/notifications/notification-history";
import { fullName } from "@/lib/format";
import { formatDateTime, todayDate } from "@/lib/dates";
import { reminderUrgency } from "@/lib/reminders";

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
  const notifications = await listOwnerNotifications(db, clinicId, owner.id);

  const contact = [
    { icon: Phone, label: "Teléfono", value: owner.phone },
    { icon: Mail, label: "Email", value: owner.email },
    { icon: IdCard, label: "DNI", value: owner.dni },
    { icon: MapPin, label: "Dirección", value: owner.address },
  ];

  return (
    <>
      <Link href="/panel/duenos" className="mb-5 inline-flex items-center gap-1 text-sm text-ink-3 transition-colors hover:text-ink">
        <ChevronLeft className="size-4" aria-hidden /> Dueños
      </Link>

      <header className="rise mb-8 flex flex-wrap items-center justify-between gap-5">
        <div className="flex items-center gap-4">
          <PersonAvatar name={name} size="lg" />
          <div>
            <h1 className="text-[34px] leading-tight">{name}</h1>
            <p className="mt-1 text-sm text-ink-3">Cliente de {clinic.name}</p>
          </div>
        </div>
        <div className="flex items-center gap-2.5">
          <EditOwnerButton owner={{ id: owner.id, firstName: owner.firstName, lastName: owner.lastName, dni: owner.dni, email: owner.email, phone: owner.phone, address: owner.address, notes: owner.notes }} />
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

      <div className="grid items-start gap-6 lg:grid-cols-[320px_1fr]">
        <div className="space-y-6">
          <Card className="rise p-5" style={{ ["--i" as string]: 1 }}>
            <h2 className="mb-4 text-lg">Contacto</h2>
            <dl className="space-y-3.5">
              {contact.map(({ icon: Icon, label, value }) => (
                <div key={label} className="flex items-start gap-3">
                  <Icon className="mt-0.5 size-4 shrink-0 text-ink-3" aria-hidden />
                  <div className="min-w-0">
                    <dt className="text-xs text-ink-3">{label}</dt>
                    <dd className="break-words text-[15px]">{value || <span className="text-ink-3">Sin cargar</span>}</dd>
                  </div>
                </div>
              ))}
            </dl>
            {owner.notes && (
              <div className="mt-5 flex gap-3 rounded-control bg-warn-soft p-3.5 text-sm text-warn-ink">
                <FileText className="mt-0.5 size-4 shrink-0" aria-hidden />
                <p>{owner.notes}</p>
              </div>
            )}
          </Card>

          <Card className="rise p-5" style={{ ["--i" as string]: 2 }}>
            <h2 className="text-lg">Acceso al portal</h2>
            <p className="mt-1.5 text-[13px] leading-relaxed text-ink-3">
              {owner.email
                ? "Compartile este enlace: entra con su email y ve las vacunas y turnos de sus mascotas."
                : "Cargá su email para que pueda entrar al portal."}
            </p>
            <div className="mt-3.5 flex items-center gap-2">
              <code className="min-w-0 flex-1 truncate rounded-control bg-sunken px-3 py-2 font-mono text-xs text-ink-2">/c/{clinic.slug}/portal</code>
              <CopyButton path={`/c/${clinic.slug}/portal`} />
            </div>
          </Card>

          <Card className="rise" style={{ ["--i" as string]: 3 }}>
            <CardHeader title="Avisos enviados" description="Recordatorios y turnos que ya se le comunicaron." />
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
          </Card>
        </div>

        <Card className="rise" style={{ ["--i" as string]: 2 }}>
          <CardHeader
            title="Mascotas"
            description={owner.pets.length ? undefined : undefined}
            action={
              <PetFormDialog
                owners={[{ value: owner.id, label: name }]}
                defaultOwnerId={owner.id}
              />
            }
          />
          <div className="p-5">
            {owner.pets.length === 0 ? (
              <EmptyState icon={<PawPrint />} title="Sin mascotas todavía" description={`Agregá a la primera mascota de ${owner.firstName}.`} />
            ) : (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                {owner.pets.map(({ pet }) => {
                  const next = pet.reminders[0];
                  return (
                    <PetCard
                      key={pet.id}
                      pet={pet}
                      next={next ? { title: next.title, dueDate: next.dueDate, urgency: reminderUrgency(next.dueDate, today, clinic.reminderLeadDays) } : null}
                      today={today}
                    />
                  );
                })}
              </div>
            )}
          </div>
        </Card>
      </div>
    </>
  );
}

import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ForbiddenError, requirePermission } from "@/server/auth/staff";
import { db } from "@/server/db";
import { listEventTypes } from "@/server/services/settings";
import { listStaff } from "@/server/services/staff-users";
import { PageHeader } from "@/components/ui/page-header";
import { SettingsTabs } from "@/components/settings/settings-tabs";
import { ClinicForm } from "@/components/settings/clinic-form";
import { EventTypesManager } from "@/components/settings/event-types-manager";
import { ServiceTypesManager } from "@/components/settings/service-types-manager";
import { AgendaSettingsForm } from "@/components/settings/agenda-settings-form";
import { listServiceTypes } from "@/server/services/service-types";
import { parseBusinessHours } from "@/lib/business-hours";
import { StaffManager } from "@/components/settings/staff-manager";
import { KennelsManager } from "@/components/settings/kennels-manager";
import { listKennels } from "@/server/services/kennels";

export const metadata: Metadata = { title: "Configuración" };

export default async function ConfigPage() {
  let ctx;
  try {
    ctx = await requirePermission("configure");
  } catch (e) {
    if (e instanceof ForbiddenError) notFound();
    throw e;
  }
  const { clinic, clinicId, user } = ctx;
  const [types, staff, serviceTypes, serviceProducts, kennels] = await Promise.all([
    listEventTypes(db, clinicId),
    listStaff(db, clinicId),
    listServiceTypes(db, clinicId),
    db.product.findMany({ where: { clinicId, kind: "SERVICE", active: true }, orderBy: { name: "asc" }, select: { id: true, name: true, priceCents: true } }),
    listKennels(db, clinicId),
  ]);

  return (
    <>
      <PageHeader title="Configuración" description="La marca de tu clínica, el plan sanitario, los turnos y el equipo." />
      <SettingsTabs
        clinica={
          <ClinicForm
            clinic={{
              name: clinic.name,
              phone: clinic.phone,
              email: clinic.email,
              address: clinic.address,
              reminderLeadDays: clinic.reminderLeadDays,
              primaryColor: clinic.primaryColor,
              logoUrl: clinic.logoUrl,
            }}
          />
        }
        plan={
          <EventTypesManager
            types={types.map((t) => ({
              id: t.id,
              name: t.name,
              category: t.category,
              species: t.species,
              repeatEveryDays: t.repeatEveryDays,
              active: t.active,
              eventCount: t._count.events,
            }))}
          />
        }
        agenda={
          <div className="space-y-12">
            <AgendaSettingsForm hours={parseBusinessHours(clinic.businessHours)} noticeLeadHours={clinic.noticeLeadHours} />
            <ServiceTypesManager
              types={serviceTypes.map((t) => ({
                id: t.id,
                name: t.name,
                area: t.area,
                defaultDurationMin: t.defaultDurationMin,
                color: t.color,
                productId: t.productId,
                productName: t.product?.name ?? null,
                priceCents: t.product?.priceCents ?? null,
                active: t.active,
                usage: t._count.appointments,
              }))}
              products={serviceProducts}
            />
          </div>
        }
        internacion={<KennelsManager kennels={kennels.map((k) => ({ id: k.id, name: k.name, area: k.area, size: k.size, active: k.active, usage: k._count.stays }))} />}
        equipo={<StaffManager staff={staff} currentUserId={user.id} />}
      />
    </>
  );
}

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
import { StaffManager } from "@/components/settings/staff-manager";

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
  const [types, staff] = await Promise.all([listEventTypes(db, clinicId), listStaff(db, clinicId)]);

  return (
    <>
      <PageHeader title="Configuración" description="La marca de tu clínica, el plan sanitario y el equipo." />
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
        equipo={<StaffManager staff={staff} currentUserId={user.id} />}
      />
    </>
  );
}

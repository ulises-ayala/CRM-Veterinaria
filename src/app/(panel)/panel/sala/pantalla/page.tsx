import type { Metadata } from "next";
import { requireStaff } from "@/server/auth/staff";
import { db } from "@/server/db";
import { callsForScreen } from "@/server/services/waiting";
import { CallsScreen } from "@/components/sala/calls-screen";
import type { ServiceArea } from "@/lib/constants";
import { SERVICE_AREA_LABEL } from "@/lib/constants";

export const metadata: Metadata = { title: "Pantalla de llamados" };

export default async function CallsPage() {
  const { clinicId, clinic } = await requireStaff();
  const { called, waiting } = await callsForScreen(db, clinicId);
  return (
    <CallsScreen
      clinicName={clinic.name}
      logoUrl={clinic.logoUrl}
      waiting={waiting}
      // Solo lo necesario para la TV: nombre de la mascota, especie, foto y área. Nada del dueño.
      calls={called.map((c) => ({
        id: c.id,
        petName: c.pet.name,
        species: c.pet.species,
        photoUrl: c.pet.photoUrl,
        area: SERVICE_AREA_LABEL[c.area as ServiceArea] ?? c.area,
        calledAt: c.calledAt?.toISOString() ?? null,
      }))}
    />
  );
}

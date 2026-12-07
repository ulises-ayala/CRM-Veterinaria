import { notFound } from "next/navigation";
import { ForbiddenError, requirePermission } from "@/server/auth/staff";

/** Toda la sección exige el permiso `reports` (ADMIN y VET). Recepción ve un 404, como si no existiera. */
export default async function StatsLayout({ children }: { children: React.ReactNode }) {
  try {
    await requirePermission("reports");
  } catch (e) {
    if (e instanceof ForbiddenError) notFound();
    throw e;
  }
  return <>{children}</>;
}

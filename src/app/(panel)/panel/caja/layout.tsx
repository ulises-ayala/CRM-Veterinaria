import { requireStaff } from "@/server/auth/staff";
import { can } from "@/server/auth/permissions";
import { CajaTabs } from "@/components/caja/caja-tabs";

/** Sección Caja: Resumen (administración) · Ingresos (/panel/cobros) · Egresos · Cuentas corrientes · Caja diaria. */
export default async function CajaLayout({ children }: { children: React.ReactNode }) {
  const { user } = await requireStaff();
  return (
    <>
      <CajaTabs canFinance={can(user.role, "finance")} />
      {children}
    </>
  );
}

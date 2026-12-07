import { requireStaff } from "@/server/auth/staff";
import { can } from "@/server/auth/permissions";
import { pendingSalesCount } from "@/server/services/sales";
import { waitingCount } from "@/server/services/waiting";
import { activeStayCount } from "@/server/services/stay-queries";
import { canStay } from "@/lib/stays";
import { db } from "@/server/db";
import { BrandScope } from "@/components/ui/brand-scope";
import { AppShell } from "@/components/layout/app-shell";
import { ROLE_LABEL, type Role } from "@/lib/constants";
import { formatDayName, todayDate } from "@/lib/dates";
import { logoutAction } from "@/app/login/actions";

export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  const { user, clinic, clinicId } = await requireStaff();
  const today = todayDate(clinic.timezone);
  const [overdueCount, pendingSales, waiting, stays] = await Promise.all([
    db.reminder.count({
      where: { clinicId, status: { in: ["PENDING", "NOTIFIED"] }, dueDate: { lt: today }, pet: { deceased: false } },
    }),
    pendingSalesCount(db, clinicId),
    waitingCount(db, clinicId),
    activeStayCount(db, clinicId),
  ]);

  return (
    <BrandScope color={clinic.primaryColor}>
      <AppShell
        clinicName={clinic.name}
        logoUrl={clinic.logoUrl}
        userName={user.name}
        roleLabel={ROLE_LABEL[user.role as Role] ?? user.role}
        isAdmin={user.role === "ADMIN"}
        canInventory={can(user.role, "inventory_view")}
        canReports={can(user.role, "reports")}
        overdueCount={overdueCount}
        pendingSalesCount={pendingSales}
        waitingCount={waiting}
        stayCount={stays}
        canHospitalize={canStay(user.role, "HOSPITALIZATION", "admit")}
        dateLabel={formatDayName(today)}
        logoutAction={logoutAction}
      >
        {children}
      </AppShell>
    </BrandScope>
  );
}

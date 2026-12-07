import Link from "next/link";
import { History } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { PetPhoto } from "@/components/ui/pet-photo";
import { STAY_KIND_LABEL, type StayKind } from "@/lib/constants";
import { formatDate } from "@/lib/dates";
import { formatARS } from "@/lib/money";
import type { listStayHistory } from "@/server/services/stay-queries";

type Row = Awaited<ReturnType<typeof listStayHistory>>[number];

/** Estadías cerradas: con alta o canceladas. */
export function StayHistory({ rows }: { rows: Row[] }) {
  if (rows.length === 0)
    return <EmptyState className="glass rounded-card" icon={<History strokeWidth={1.75} />} title="Todavía no hay estadías cerradas" description="Cuando des un alta, la estadía queda acá con su informe." />;
  return (
    <ul className="glass divide-y divide-line rounded-card px-2 py-1.5 sm:px-3">
      {rows.map((s) => {
        const end = s.dischargedAt ?? s.updatedAt;
        const owner = s.owner ? `${s.owner.firstName} ${s.owner.lastName}`.trim() : null;
        return (
          <li key={s.id}>
            <Link href={`/panel/internacion/${s.id}`} className="flex flex-wrap items-center gap-3 rounded-control px-3 py-3 transition-colors hover:bg-sunken">
              <PetPhoto species={s.pet.species} photoUrl={s.pet.photoUrl} name={s.pet.name} size="sm" />
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold">{s.pet.name} <span className="font-normal text-ink-3">· {owner ?? "Sin dueño"}</span></p>
                <p className="tnum text-[13px] text-ink-3">{formatDate(s.admittedAt)} a {formatDate(end)}{s.reason ? ` · ${s.reason}` : ""}</p>
              </div>
              <Badge tone={s.kind === "HOSPITALIZATION" ? "info" : "apricot"}>{STAY_KIND_LABEL[s.kind as StayKind]}</Badge>
              {s.status === "CANCELLED" ? <Badge>Cancelada</Badge> : s.sale ? <span className="tnum text-sm font-semibold">{formatARS(s.sale.totalCents)}</span> : null}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

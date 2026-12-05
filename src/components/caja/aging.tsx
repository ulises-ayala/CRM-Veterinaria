import { AGING_BUCKETS, AGING_LABEL, type AgingTotals } from "@/lib/account-math";
import { formatARS } from "@/lib/money";
import { cn } from "@/lib/format";

/** Tonos de más reciente a más vieja: la antigüedad se lee por luminosidad y por el texto, no solo por color. */
const TONE = ["bg-brand-200", "bg-apricot-soft", "bg-apricot", "bg-danger"] as const;

/** Antigüedad de una deuda en cuatro tramos: barra proporcional + lista con los montos. */
export function AgingBreakdown({ aging, className }: { aging: AgingTotals; className?: string }) {
  const total = AGING_BUCKETS.reduce((n, b) => n + aging[b], 0);
  if (total <= 0) return null;
  return (
    <div className={className}>
      <div className="flex h-2.5 gap-0.5 overflow-hidden rounded-full bg-sunken" role="img" aria-label={`Antigüedad de la deuda: ${AGING_BUCKETS.filter((b) => aging[b] > 0).map((b) => `${AGING_LABEL[b]} ${formatARS(aging[b])}`).join(", ")}`}>
        {AGING_BUCKETS.map((b, i) => aging[b] > 0 && <span key={b} className={cn("h-full first:rounded-l-full last:rounded-r-full", TONE[i])} style={{ width: `${(aging[b] / total) * 100}%` }} />)}
      </div>
      <ul className="mt-3 grid grid-cols-2 gap-x-6 gap-y-2 sm:grid-cols-4">
        {AGING_BUCKETS.map((b, i) => (
          <li key={b} className="min-w-0">
            <p className="flex items-center gap-1.5 text-[12.5px] text-ink-3"><span className={cn("size-2 shrink-0 rounded-full", TONE[i])} aria-hidden />{AGING_LABEL[b]}</p>
            <p className={cn("tnum text-[16px] font-semibold", aging[b] === 0 && "text-ink-3")}>{formatARS(aging[b])}</p>
          </li>
        ))}
      </ul>
    </div>
  );
}

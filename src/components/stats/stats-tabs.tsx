import Link from "next/link";
import { cn } from "@/lib/format";

export const STATS_VIEWS = ["indicadores", "reportes", "analisis"] as const;
export type StatsView = (typeof STATS_VIEWS)[number];
const LABEL: Record<StatsView, string> = { indicadores: "Indicadores", reportes: "Reportes", analisis: "Análisis" };

export function isStatsView(v: string | undefined): v is StatsView {
  return !!v && (STATS_VIEWS as readonly string[]).includes(v);
}

/** Pestañas de Estadísticas (?vista=). Conservan el período elegido. */
export function StatsTabs({ active, period }: { active: StatsView; period: URLSearchParams }) {
  const href = (v: StatsView) => {
    const p = new URLSearchParams(period);
    if (v !== "indicadores") p.set("vista", v);
    return `/panel/estadisticas${p.size ? `?${p}` : ""}`;
  };
  return (
    <nav aria-label="Vista" className="mb-6 inline-flex max-w-full gap-0.5 overflow-x-auto rounded-full bg-sunken p-1">
      {STATS_VIEWS.map((v) => (
        <Link
          key={v}
          href={href(v)}
          replace
          aria-current={active === v ? "page" : undefined}
          className={cn(
            "inline-flex h-8 shrink-0 items-center rounded-full px-4 text-sm font-medium transition-[background-color,color,transform] duration-150 ease-snap active:scale-[0.97]",
            active === v ? "bg-surface text-ink shadow-[0_0_0_1px_var(--line)]" : "text-ink-2 hover:text-ink",
          )}
        >
          {LABEL[v]}
        </Link>
      ))}
    </nav>
  );
}

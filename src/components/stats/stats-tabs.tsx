import Link from "next/link";
import { tabClass, tabsTrackClass } from "@/components/charts/panel-kit";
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
    <nav aria-label="Vista" className={cn(tabsTrackClass, "mb-5")}>
      {STATS_VIEWS.map((v) => (
        <Link key={v} href={href(v)} replace aria-current={active === v ? "page" : undefined} className={tabClass(active === v)}>
          {LABEL[v]}
        </Link>
      ))}
    </nav>
  );
}

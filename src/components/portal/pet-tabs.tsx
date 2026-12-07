"use client";

import * as React from "react";
import { CalendarClock, ClipboardList } from "lucide-react";
import { cn } from "@/lib/format";

type TabId = "historia" | "citas";

/** Pestañas de la ficha del portal: historia clínica y próximas citas. */
export function PetTabs({
  history,
  upcoming,
  upcomingCount,
  defaultTab = "historia",
}: {
  history: React.ReactNode;
  upcoming: React.ReactNode;
  upcomingCount: number;
  defaultTab?: TabId;
}) {
  const [tab, setTab] = React.useState<TabId>(defaultTab);
  const tabs: { id: TabId; label: string; icon: React.ReactNode; count?: number }[] = [
    { id: "historia", label: "Historia clínica", icon: <ClipboardList className="hidden size-[18px] sm:block" strokeWidth={1.75} aria-hidden /> },
    { id: "citas", label: "Próximas citas", icon: <CalendarClock className="hidden size-[18px] sm:block" strokeWidth={1.75} aria-hidden />, count: upcomingCount },
  ];

  function onKeyDown(e: React.KeyboardEvent) {
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
    e.preventDefault();
    const next = tab === "historia" ? "citas" : "historia";
    setTab(next);
    document.getElementById(`tab-${next}`)?.focus();
  }

  return (
    <div>
      <div
        role="tablist"
        aria-label="Información de la mascota"
        onKeyDown={onKeyDown}
        className="glass-strong sticky top-3 z-10 grid grid-cols-2 gap-1 rounded-full p-1.5"
      >
        {tabs.map((t) => {
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              id={`tab-${t.id}`}
              type="button"
              role="tab"
              aria-selected={active}
              aria-controls={`panel-${t.id}`}
              tabIndex={active ? 0 : -1}
              onClick={() => setTab(t.id)}
              className={cn(
                "inline-flex h-12 items-center justify-center gap-2 rounded-full text-[15px] font-medium transition-[background-color,color,transform] duration-200 ease-[var(--ease-out)] active:scale-[0.97] sm:text-[16px]",
                active ? "bg-night text-night-fg" : "text-ink-2 [@media(hover:hover)]:hover:bg-white/70 [@media(hover:hover)]:hover:text-ink",
              )}
            >
              {t.icon}
              {t.label}
              {t.count ? (
                <span
                  className={cn(
                    "tnum grid h-6 min-w-6 place-items-center rounded-full px-1.5 text-[13px] font-semibold",
                    active ? "bg-white/20 text-night-fg" : "bg-sunken text-ink-2",
                  )}
                >
                  {t.count}
                </span>
              ) : null}
            </button>
          );
        })}
      </div>

      <div
        role="tabpanel"
        id="panel-historia"
        aria-labelledby="tab-historia"
        hidden={tab !== "historia"}
        className="mt-3 space-y-3 text-[16px] [&:not([hidden])]:animate-[fade-up_220ms_var(--ease-out)_both]"
      >
        {history}
      </div>
      <div
        role="tabpanel"
        id="panel-citas"
        aria-labelledby="tab-citas"
        hidden={tab !== "citas"}
        className="mt-3 space-y-3 text-[16px] [&:not([hidden])]:animate-[fade-up_220ms_var(--ease-out)_both]"
      >
        {upcoming}
      </div>
    </div>
  );
}

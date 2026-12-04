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
    { id: "historia", label: "Historia clínica", icon: <ClipboardList className="size-[18px]" aria-hidden /> },
    { id: "citas", label: "Próximas citas", icon: <CalendarClock className="size-[18px]" aria-hidden />, count: upcomingCount },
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
        className="sticky top-0 z-10 -mx-5 grid grid-cols-2 border-b border-line bg-paper/95 px-5 backdrop-blur"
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
                "relative inline-flex h-14 items-center justify-center gap-2 text-[16px] font-semibold transition-colors duration-150 active:opacity-70",
                "after:absolute after:inset-x-3 after:bottom-[-1px] after:h-[3px] after:rounded-full after:transition-colors",
                active ? "text-ink after:bg-brand" : "text-ink-3 after:bg-transparent [@media(hover:hover)]:hover:text-ink",
              )}
            >
              {t.icon}
              {t.label}
              {t.count ? (
                <span
                  className={cn(
                    "tnum grid h-6 min-w-6 place-items-center rounded-full px-1.5 text-[13px] font-semibold",
                    active ? "bg-night text-night-fg" : "bg-sunken text-ink-2",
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
        className="mt-7 space-y-10 text-[16px] [&:not([hidden])]:animate-[fade-up_220ms_var(--ease-out)_both]"
      >
        {history}
      </div>
      <div
        role="tabpanel"
        id="panel-citas"
        aria-labelledby="tab-citas"
        hidden={tab !== "citas"}
        className="mt-7 space-y-10 text-[16px] [&:not([hidden])]:animate-[fade-up_220ms_var(--ease-out)_both]"
      >
        {upcoming}
      </div>
    </div>
  );
}

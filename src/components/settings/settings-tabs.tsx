"use client";

import * as React from "react";
import * as Tabs from "@radix-ui/react-tabs";
import { BedDouble, CalendarClock, Palette, ShieldPlus, Users } from "lucide-react";
import { cn } from "@/lib/format";

const ITEMS = [
  { value: "clinica", label: "Clínica y marca", hint: "Datos, color y logo", icon: Palette },
  { value: "plan", label: "Plan sanitario", hint: "Vacunas y cada cuánto se repiten", icon: ShieldPlus },
  { value: "agenda", label: "Turnos y sala", hint: "Servicios, horarios y avisos", icon: CalendarClock },
  { value: "internacion", label: "Internación", hint: "Jaulas y boxes", icon: BedDouble },
  { value: "equipo", label: "Equipo", hint: "Quién entra y qué puede hacer", icon: Users },
] as const;

/** Navegación lateral en escritorio; en celular, tabs en una fila desplazable. */
export function SettingsTabs({ clinica, plan, agenda, internacion, equipo }: { clinica: React.ReactNode; plan: React.ReactNode; agenda: React.ReactNode; internacion: React.ReactNode; equipo: React.ReactNode }) {
  const [value, setValue] = React.useState<string>("clinica");
  React.useEffect(() => {
    const h = window.location.hash.replace("#", "");
    if (ITEMS.some((i) => i.value === h)) setValue(h);
  }, []);
  return (
    <Tabs.Root
      value={value}
      orientation="vertical"
      onValueChange={(v) => {
        setValue(v);
        history.replaceState(null, "", `#${v}`);
      }}
      className="lg:grid lg:grid-cols-[230px_minmax(0,1fr)] lg:gap-14"
    >
      <Tabs.List
        aria-label="Secciones de configuración"
        className="-mx-1 mb-8 flex gap-1 overflow-x-auto px-1 pb-1 lg:sticky lg:top-24 lg:mx-0 lg:mb-0 lg:flex-col lg:gap-0.5 lg:self-start lg:overflow-visible lg:px-0"
      >
        {ITEMS.map(({ value: v, label, hint, icon: Icon }) => (
          <Tabs.Trigger
            key={v}
            value={v}
            className={cn(
              "flex shrink-0 items-center gap-3 rounded-control px-3.5 py-2.5 text-left text-sm font-medium text-ink-2",
              "transition-[background-color,color,transform] duration-150 ease-snap active:scale-[0.98]",
              "[@media(hover:hover)]:hover:bg-sunken [@media(hover:hover)]:hover:text-ink",
              "data-[state=active]:bg-night data-[state=active]:text-night-fg",
            )}
          >
            <Icon className="size-[18px] shrink-0" aria-hidden />
            <span className="min-w-0">
              <span className="block">{label}</span>
              <span className="mt-0.5 hidden text-xs font-normal opacity-70 lg:block">{hint}</span>
            </span>
          </Tabs.Trigger>
        ))}
      </Tabs.List>
      <div className="min-w-0">
        <Tabs.Content value="clinica" className="focus-visible:outline-none">{clinica}</Tabs.Content>
        <Tabs.Content value="plan" className="focus-visible:outline-none">{plan}</Tabs.Content>
        <Tabs.Content value="agenda" className="focus-visible:outline-none">{agenda}</Tabs.Content>
        <Tabs.Content value="internacion" className="focus-visible:outline-none">{internacion}</Tabs.Content>
        <Tabs.Content value="equipo" className="focus-visible:outline-none">{equipo}</Tabs.Content>
      </div>
    </Tabs.Root>
  );
}

"use client";

import * as React from "react";
import * as Tabs from "@radix-ui/react-tabs";
import { Palette, ShieldPlus, Users } from "lucide-react";
import { cn } from "@/lib/format";

const ITEMS = [
  { value: "clinica", label: "Clínica y marca", icon: Palette },
  { value: "plan", label: "Plan sanitario", icon: ShieldPlus },
  { value: "equipo", label: "Equipo", icon: Users },
] as const;

export function SettingsTabs({ clinica, plan, equipo }: { clinica: React.ReactNode; plan: React.ReactNode; equipo: React.ReactNode }) {
  const [value, setValue] = React.useState<string>("clinica");
  React.useEffect(() => {
    const h = window.location.hash.replace("#", "");
    if (ITEMS.some((i) => i.value === h)) setValue(h);
  }, []);
  return (
    <Tabs.Root
      value={value}
      onValueChange={(v) => {
        setValue(v);
        history.replaceState(null, "", `#${v}`);
      }}
    >
      <Tabs.List aria-label="Secciones de configuración" className="-mx-1 mb-6 flex gap-1 overflow-x-auto px-1 pb-1">
        {ITEMS.map(({ value: v, label, icon: Icon }) => (
          <Tabs.Trigger
            key={v}
            value={v}
            className={cn(
              "inline-flex h-10 shrink-0 items-center gap-2 rounded-full px-4 text-sm font-medium text-ink-2",
              "transition-[background-color,color,transform] duration-150 ease-snap active:scale-[0.97]",
              "[@media(hover:hover)]:hover:bg-sunken [@media(hover:hover)]:hover:text-ink",
              "data-[state=active]:bg-brand-100 data-[state=active]:text-brand-800",
            )}
          >
            <Icon className="size-4" aria-hidden /> {label}
          </Tabs.Trigger>
        ))}
      </Tabs.List>
      <Tabs.Content value="clinica" className="focus-visible:outline-none">{clinica}</Tabs.Content>
      <Tabs.Content value="plan" className="focus-visible:outline-none">{plan}</Tabs.Content>
      <Tabs.Content value="equipo" className="focus-visible:outline-none">{equipo}</Tabs.Content>
    </Tabs.Root>
  );
}

"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bell, CalendarDays, LayoutDashboard, LogOut, Menu, PawPrint, Search, Settings, Users } from "lucide-react";
import { cn, initials } from "@/lib/format";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { HuellaMark } from "@/components/ui/logo";
import { NAV_ITEMS } from "./nav";
import { CommandPalette } from "./command-palette";

const ICONS = { home: LayoutDashboard, users: Users, paw: PawPrint, calendar: CalendarDays, bell: Bell, settings: Settings };

interface ShellProps {
  clinicName: string;
  logoUrl: string | null;
  userName: string;
  roleLabel: string;
  isAdmin: boolean;
  overdueCount: number;
  dateLabel: string;
  logoutAction: () => Promise<void>;
  children: React.ReactNode;
}

function NavList({ isAdmin, overdueCount, onNavigate }: { isAdmin: boolean; overdueCount: number; onNavigate?: () => void }) {
  const pathname = usePathname();
  return (
    <nav aria-label="Principal" className="flex flex-col gap-1">
      {NAV_ITEMS.filter((i) => !("adminOnly" in i && i.adminOnly) || isAdmin).map((item) => {
        const Icon = ICONS[item.icon];
        const active = "exact" in item && item.exact ? pathname === item.href : pathname.startsWith(item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={onNavigate}
            aria-current={active ? "page" : undefined}
            className={cn(
              "group flex h-10 items-center gap-3 rounded-[0.7rem] px-3 text-[14.5px] font-medium",
              "transition-[background-color,color,box-shadow,transform] duration-150 ease-snap active:scale-[0.98]",
              active ? "bg-surface text-ink shadow-sm" : "text-ink-2 hover:bg-surface/70 hover:text-ink",
            )}
          >
            <Icon className={cn("size-[18px] transition-colors duration-150", active ? "text-brand-700" : "text-ink-3 group-hover:text-ink-2")} aria-hidden />
            <span className="flex-1">{item.label}</span>
            {item.icon === "bell" && overdueCount > 0 && (
              <span className="tnum grid h-5 min-w-5 place-items-center rounded-full bg-danger px-1.5 text-[11px] font-semibold text-white" aria-label={`${overdueCount} vencidos`}>
                {overdueCount}
              </span>
            )}
          </Link>
        );
      })}
    </nav>
  );
}

function SidebarContent(props: Omit<ShellProps, "children" | "dateLabel"> & { onNavigate?: () => void }) {
  return (
    <div className="flex h-full flex-col px-3.5 pb-4 pt-5">
      <Link href="/panel" onClick={props.onNavigate} className="mb-7 flex items-center gap-3 rounded-[0.8rem] px-1.5 py-1">
        {props.logoUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={props.logoUrl} alt="" className="size-10 rounded-[0.8rem] object-cover" />
        ) : (
          <span className="grid size-10 shrink-0 place-items-center rounded-[0.8rem] bg-brand text-brand-fg shadow-[inset_0_1px_0_oklch(1_0_0/0.18),var(--elev-sm)]">
            <PawPrint className="size-5" strokeWidth={2.1} aria-hidden />
          </span>
        )}
        <span className="min-w-0">
          <span className="line-clamp-2 font-display text-[17px] font-semibold leading-tight">{props.clinicName}</span>
          <span className="block text-xs text-ink-3">Panel de gestión</span>
        </span>
      </Link>
      <NavList isAdmin={props.isAdmin} overdueCount={props.overdueCount} onNavigate={props.onNavigate} />
      <div className="mt-auto">
        <div className="rounded-[0.9rem] border border-line bg-surface/70 p-3">
          <div className="flex items-center gap-3">
            <span className="grid size-9 shrink-0 place-items-center rounded-full bg-brand-100 text-[13px] font-semibold text-brand-800" aria-hidden>
              {initials(props.userName)}
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold leading-tight">{props.userName}</p>
              <p className="truncate text-xs text-ink-3">{props.roleLabel}</p>
            </div>
          </div>
          <form action={props.logoutAction} className="mt-3">
            <button
              type="submit"
              className="flex h-8 w-full items-center justify-center gap-2 rounded-[0.55rem] text-[13px] font-medium text-ink-2 transition-[background-color,color,transform] duration-150 hover:bg-sunken hover:text-ink active:scale-[0.97]"
            >
              <LogOut className="size-4" aria-hidden /> Cerrar sesión
            </button>
          </form>
        </div>
        <p className="mt-3 flex items-center justify-center gap-1.5 text-[11px] text-ink-3">
          <HuellaMark className="size-4 rounded-[0.35rem] [&>svg]:size-2.5" /> Hecho con Huella
        </p>
      </div>
    </div>
  );
}

export function AppShell({ children, dateLabel, ...props }: ShellProps) {
  const [open, setOpen] = React.useState(false);
  const [searchOpen, setSearchOpen] = React.useState(false);
  const [mac, setMac] = React.useState(false);

  React.useEffect(() => {
    setMac(/Mac|iPhone|iPad/i.test(navigator.platform));
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearchOpen((o) => !o);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[264px_1fr]">
      <a
        href="#contenido"
        className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[90] focus:rounded-control focus:bg-surface focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:shadow-md"
      >
        Saltar al contenido
      </a>
      <aside className="sticky top-0 hidden h-dvh border-r border-line bg-sunken/70 lg:block">
        <SidebarContent {...props} />
      </aside>

      <div className="min-w-0">
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b border-line bg-paper/85 px-4 backdrop-blur-md sm:px-8">
          <div className="flex min-w-0 items-center gap-2">
            <button
              type="button"
              aria-label="Abrir menú"
              onClick={() => setOpen(true)}
              className="-ml-1.5 grid size-10 place-items-center rounded-lg text-ink-2 transition-[background-color,transform] duration-150 hover:bg-sunken active:scale-95 lg:hidden"
            >
              <Menu className="size-5" />
            </button>
            <span className="truncate font-display text-[17px] font-semibold lg:hidden">{props.clinicName}</span>
            <span className="hidden text-sm text-ink-2 first-letter:uppercase sm:block">{dateLabel}</span>
          </div>
          <button
            type="button"
            onClick={() => setSearchOpen(true)}
            aria-label="Buscar mascotas o dueños"
            aria-keyshortcuts="Control+K Meta+K"
            className="group flex h-10 items-center gap-2.5 rounded-control border border-line-strong bg-surface px-3 text-sm text-ink-3 shadow-xs transition-[background-color,border-color,transform] duration-150 hover:bg-sunken active:scale-[0.98] max-sm:w-10 max-sm:justify-center max-sm:px-0 sm:w-72"
          >
            <Search className="size-4 shrink-0" aria-hidden />
            <span className="hidden flex-1 text-left sm:block">Buscar mascota o dueño…</span>
            <kbd className="hidden rounded-md border border-line-strong px-1.5 py-0.5 text-[11px] font-medium text-ink-3 sm:block">{mac ? "⌘ K" : "Ctrl K"}</kbd>
          </button>
        </header>
        <main id="contenido" tabIndex={-1} className="mx-auto w-full max-w-[1180px] px-4 pb-20 pt-7 outline-none sm:px-8 sm:pt-9">{children}</main>
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent title="Menú" side="left" hideTitle className="bg-sunken">
          <SidebarContent {...props} onNavigate={() => setOpen(false)} />
        </DialogContent>
      </Dialog>
      <CommandPalette open={searchOpen} onOpenChange={setSearchOpen} />
    </div>
  );
}

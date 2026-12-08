"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  BedDouble,
  Bell,
  Bone,
  Boxes,
  CalendarDays,
  CalendarPlus,
  ChartColumn,
  ClipboardPlus,
  DoorOpen,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  PawPrint,
  Plus,
  Search,
  Settings,
  ShoppingCart,
  Sun,
  TrendingDown,
  UserPlus,
  UserRound,
  Users,
  Wallet,
} from "lucide-react";
import { cn, initials } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { DropdownContent, DropdownItem, DropdownMenu, DropdownSeparator, DropdownTrigger } from "@/components/ui/dropdown";
import { useTheme } from "@/components/theme/theme";
import { NAV_ITEMS } from "./nav";
import { CommandPalette, type PaletteMode } from "./command-palette";

const ICONS = { home: LayoutDashboard, users: Users, paw: PawPrint, calendar: CalendarDays, bell: Bell, wallet: Wallet, settings: Settings, cart: ShoppingCart, boxes: Boxes, door: DoorOpen, bed: BedDouble, chart: ChartColumn };

/** Menú "+ Nuevo": cada opción navega a su página con ?nuevo=1 (los flujos los conecta cada pantalla). */
const NEW_ITEMS = [
  { label: "Mascota", href: "/panel/mascotas?nuevo=1", icon: PawPrint },
  { label: "Dueño", href: "/panel/duenos?nuevo=1", icon: UserPlus },
  { label: "Turno", href: "/panel/agenda?nuevo=1", icon: CalendarPlus },
  { label: "Venta", href: "/panel/ventas/nueva", icon: ShoppingCart },
  { label: "Internación", href: "/panel/internacion?nuevo=hospitalizacion", icon: BedDouble, hospital: true },
  { label: "Guardería", href: "/panel/internacion?nuevo=guarderia", icon: Bone },
  { label: "Cobro", href: "/panel/cobros?nuevo=1", icon: Wallet },
  { label: "Egreso", href: "/panel/caja/egresos?nuevo=1", icon: TrendingDown },
  /** Sin href: abre el buscador en modo "elegí la mascota" y navega a /panel/mascotas/<id>?evento=1. */
  { label: "Registrar evento", href: null, icon: ClipboardPlus },
] as const;

interface ShellProps {
  clinicName: string;
  logoUrl: string | null;
  userName: string;
  roleLabel: string;
  isAdmin: boolean;
  canInventory: boolean;
  canReports: boolean;
  overdueCount: number;
  pendingSalesCount: number;
  waitingCount: number;
  stayCount: number;
  canHospitalize: boolean;
  dateLabel: string;
  logoutAction: () => Promise<void>;
  children: React.ReactNode;
}

function NavList({ isAdmin, canInventory, canReports, overdueCount, pendingSalesCount, waitingCount, stayCount, onNavigate }: { isAdmin: boolean; canInventory: boolean; canReports: boolean; overdueCount: number; pendingSalesCount: number; waitingCount: number; stayCount: number; onNavigate?: () => void }) {
  const pathname = usePathname();
  return (
    <nav aria-label="Principal" className="flex flex-col gap-0.5">
      {NAV_ITEMS.filter((i) => (!("adminOnly" in i && i.adminOnly) || isAdmin) && (!("inventoryOnly" in i && i.inventoryOnly) || canInventory) && (!("reportsOnly" in i && i.reportsOnly) || canReports)).map((item) => {
        const Icon = ICONS[item.icon];
        const active = "exact" in item && item.exact ? pathname === item.href : [item.href, ...("also" in item ? item.also : [])].some((h) => pathname.startsWith(h));
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={onNavigate}
            aria-current={active ? "page" : undefined}
            className={cn(
              // Alto fluido: con poco alto de ventana (zoom alto) los ítems se achican en vez de pedir scroll.
              "group flex h-[clamp(30px,4.3dvh,40px)] shrink-0 items-center gap-3 rounded-full px-3.5 text-[14.5px] font-medium",
              "transition-[background-color,color,transform] duration-150 ease-snap active:scale-[0.98]",
              active ? "bg-night text-night-fg" : "text-ink-2 hover:bg-white/70 hover:text-ink",
            )}
          >
            <Icon className="size-[18px]" strokeWidth={1.75} aria-hidden />
            <span className="flex-1">{item.label}</span>
            {item.icon === "cart" && pendingSalesCount > 0 && (
              <span
                className="tnum grid h-5 min-w-5 place-items-center rounded-full bg-apricot px-1.5 text-[11px] font-semibold text-apricot-fg"
                aria-label={`${pendingSalesCount} pendientes de cobro`}
              >
                {pendingSalesCount}
              </span>
            )}
            {item.icon === "door" && waitingCount > 0 && (
              <span
                className="tnum grid h-5 min-w-5 place-items-center rounded-full bg-apricot px-1.5 text-[11px] font-semibold text-apricot-fg"
                aria-label={`${waitingCount} en espera`}
              >
                {waitingCount}
              </span>
            )}
            {item.icon === "bed" && stayCount > 0 && (
              <span
                className="tnum grid h-5 min-w-5 place-items-center rounded-full bg-apricot px-1.5 text-[11px] font-semibold text-apricot-fg"
                aria-label={`${stayCount} internados o en guardería`}
              >
                {stayCount}
              </span>
            )}
            {item.icon === "bell" && overdueCount > 0 && (
              <span
                className="tnum grid h-5 min-w-5 place-items-center rounded-full bg-danger px-1.5 text-[11px] font-semibold text-snow"
                aria-label={`${overdueCount} vencidos`}
              >
                {overdueCount}
              </span>
            )}
          </Link>
        );
      })}
    </nav>
  );
}

function SidebarContent(props: Omit<ShellProps, "children" | "dateLabel" | "userName" | "roleLabel" | "logoutAction"> & { onNavigate?: () => void }) {
  return (
    <div className="flex h-full flex-col px-3 pb-3 pt-[clamp(12px,2dvh,18px)] text-ink">
      <Link href="/panel" onClick={props.onNavigate} className={cn("mb-[clamp(10px,2.6dvh,24px)] flex shrink-0 items-center gap-3 rounded-full px-1.5 py-1", props.onNavigate && "pr-11")}>
        {props.logoUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={props.logoUrl} alt="" className="size-11 rounded-full border border-edge object-cover" />
        ) : (
          <span className="grid size-11 shrink-0 place-items-center rounded-full bg-brand text-brand-fg">
            <PawPrint className="size-5" strokeWidth={1.9} aria-hidden />
          </span>
        )}
        <span className="min-w-0">
          <span className="line-clamp-2 text-[16px] font-semibold leading-[1.15] tracking-[-0.01em]">{props.clinicName}</span>
          <span className="mt-0.5 block text-xs text-ink-3">Panel de gestión</span>
        </span>
      </Link>
      <NavList isAdmin={props.isAdmin} canInventory={props.canInventory} canReports={props.canReports} overdueCount={props.overdueCount} pendingSalesCount={props.pendingSalesCount} waitingCount={props.waitingCount} stayCount={props.stayCount} onNavigate={props.onNavigate} />
    </div>
  );
}

/** Sesión: ícono de persona arriba a la derecha, con el nombre, el rol y "Cerrar sesión". */
function UserMenu({ userName, roleLabel, isAdmin, logoutAction }: { userName: string; roleLabel: string; isAdmin: boolean; logoutAction: () => Promise<void> }) {
  const router = useRouter();
  const [pending, startTransition] = React.useTransition();
  const theme = useTheme();
  return (
    <DropdownMenu>
      <DropdownTrigger asChild>
        <button
          type="button"
          aria-label={`Cuenta de ${userName}`}
          title={userName}
          className="pill-white grid size-10 shrink-0 place-items-center rounded-full text-ink transition-[background-color,transform] duration-150 hover:bg-white active:scale-95 data-[state=open]:bg-white"
        >
          <UserRound className="size-[18px]" strokeWidth={1.75} aria-hidden />
        </button>
      </DropdownTrigger>
      <DropdownContent className="min-w-[240px]">
        <div className="flex items-center gap-3 px-2.5 py-2">
          <span className="grid size-9 shrink-0 place-items-center rounded-full bg-brand-100 text-[13px] font-semibold text-brand-800" aria-hidden>
            {initials(userName)}
          </span>
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold leading-tight">{userName}</p>
            <p className="truncate text-xs text-ink-3">{roleLabel}</p>
          </div>
        </div>
        <DropdownSeparator />
        {isAdmin && (
          <DropdownItem onSelect={() => router.push("/panel/configuracion")}>
            <Settings aria-hidden /> Configuración
          </DropdownItem>
        )}
        {/* El menú queda abierto para ver el cambio */}
        <DropdownItem onSelect={(e) => { e.preventDefault(); theme.toggle(); }}>
          {theme.dark ? <Sun aria-hidden /> : <Moon aria-hidden />} {theme.dark ? "Modo claro" : "Modo oscuro"}
        </DropdownItem>
        <DropdownSeparator />
        <DropdownItem disabled={pending} onSelect={() => startTransition(() => logoutAction())}>
          <LogOut aria-hidden /> Cerrar sesión
        </DropdownItem>
      </DropdownContent>
    </DropdownMenu>
  );
}

function isTyping(t: EventTarget | null) {
  const el = t as HTMLElement | null;
  if (!el) return false;
  return el.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(el.tagName) || el.getAttribute?.("role") === "combobox";
}

interface SalaSummary {
  waiting: number;
  unread: { ticketId: string; count: number; petName: string; author: string; body: string; mine: boolean }[];
}

/**
 * Sala de espera "en vivo": cada ~10 s (solo con la pestaña visible) trae cuántos esperan y los mensajes
 * sin leer. Actualiza la insignia del menú y avisa con un toast cuando llega un mensaje nuevo para vos.
 */
function useSalaWatcher(initialWaiting: number) {
  const router = useRouter();
  const [waiting, setWaiting] = React.useState(initialWaiting);
  const seen = React.useRef<Map<string, number> | null>(null);
  React.useEffect(() => setWaiting(initialWaiting), [initialWaiting]);
  React.useEffect(() => {
    let alive = true;
    async function poll() {
      if (document.visibilityState !== "visible") return;
      try {
        const r = await fetch("/api/sala/summary", { cache: "no-store" });
        if (!r.ok || !alive) return;
        const d = (await r.json()) as SalaSummary;
        setWaiting(d.waiting);
        const prev = seen.current;
        const next = new Map(d.unread.map((u) => [u.ticketId, u.count]));
        seen.current = next;
        if (!prev) return;
        // Si ya está abierta la conversación en pantalla, no hace falta el aviso.
        if (document.querySelector('[aria-label="Conversación"]')) return;
        for (const u of d.unread) {
          if (!u.mine || u.count <= (prev.get(u.ticketId) ?? 0)) continue;
          toast(`${u.author.replace(/^Dra?\.\s*/, "")} te escribió por ${u.petName}`, {
            description: u.body.length > 90 ? `${u.body.slice(0, 90)}…` : u.body,
            action: { label: "Abrir", onClick: () => router.push(`/panel/sala?ticket=${u.ticketId}`) },
          });
        }
      } catch {
        /* sin conexión: se reintenta en el próximo ciclo */
      }
    }
    void poll();
    const t = setInterval(poll, 10_000);
    const onVis = () => document.visibilityState === "visible" && void poll();
    document.addEventListener("visibilitychange", onVis);
    return () => {
      alive = false;
      clearInterval(t);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [router]);
  return waiting;
}

/** Fecha en dos tonos: "Sábado · 6 de diciembre". */
function DateLabel({ label }: { label: string }) {
  const [day, ...rest] = label.split(" ");
  return (
    <span className="hidden whitespace-nowrap text-[15px] font-medium sm:block">
      <span className="text-ink first-letter:uppercase inline-block">{day}</span>
      {rest.length > 0 && <span className="text-ink-3"> · {rest.join(" ")}</span>}
    </span>
  );
}

export function AppShell({ children, dateLabel, userName, roleLabel, logoutAction, ...sidebarProps }: ShellProps) {
  const props = sidebarProps;
  const router = useRouter();
  const waitingCount = useSalaWatcher(props.waitingCount);
  const [open, setOpen] = React.useState(false);
  const [searchOpen, setSearchOpen] = React.useState(false);
  const [newOpen, setNewOpen] = React.useState(false);
  const [paletteMode, setPaletteMode] = React.useState<PaletteMode>("search");
  const [mac, setMac] = React.useState(false);

  React.useEffect(() => {
    setMac(/Mac|iPhone|iPad/i.test(navigator.platform));
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteMode("search");
        setSearchOpen((o) => !o);
        return;
      }
      if (e.key.toLowerCase() !== "n" || e.metaKey || e.ctrlKey || e.altKey || e.shiftKey || e.repeat) return;
      if (isTyping(e.target) || document.querySelector('[role="dialog"], [role="menu"]')) return;
      e.preventDefault();
      setNewOpen(true);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  React.useEffect(() => {
    const onPick = () => {
      setPaletteMode("pick-pet");
      setSearchOpen(true);
    };
    window.addEventListener("huella:pick-pet", onPick);
    return () => window.removeEventListener("huella:pick-pet", onPick);
  }, []);

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[260px_1fr]">
      <a
        href="#contenido"
        className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[90] focus:rounded-control focus:bg-surface focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:shadow-pop"
      >
        Saltar al contenido
      </a>
      {/* Sidebar pegada al borde, de alto completo y fija mientras se scrollea el contenido. Nunca scrollea: los ítems se achican. */}
      <div className="hidden lg:block">
        <aside className="sticky top-0 h-dvh overflow-hidden border-r border-white/70 bg-white/45 backdrop-blur-xl">
          <SidebarContent {...sidebarProps} waitingCount={waitingCount} />
        </aside>
      </div>

      <div className="min-w-0">
        {/* Topbar en cápsula de vidrio: flota sobre el contenido que se scrollea por debajo. */}
        <header className="sticky top-0 z-30 px-3 pt-3 sm:px-6">
          <div className="glass-strong flex h-14 items-center justify-between gap-3 rounded-full pl-2 pr-2 sm:pl-5">
          <div className="flex min-w-0 items-center gap-2">
            <button
              type="button"
              aria-label="Abrir menú"
              onClick={() => setOpen(true)}
              className="pill-white grid size-10 shrink-0 place-items-center rounded-full text-ink transition-[background-color,transform] duration-150 hover:bg-white active:scale-95 lg:hidden"
            >
              <Menu className="size-[18px]" strokeWidth={1.75} />
            </button>
            <span className="truncate pl-1 text-[16px] font-semibold lg:hidden">{props.clinicName}</span>
            <DateLabel label={dateLabel} />
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => { setPaletteMode("search"); setSearchOpen(true); }}
              aria-label="Buscar mascotas o dueños"
              aria-keyshortcuts="Control+K Meta+K"
              className="pill-white group flex h-10 items-center gap-2.5 rounded-full px-4 text-sm text-ink-3 transition-[background-color,transform] duration-150 hover:bg-white active:scale-[0.98] max-sm:w-10 max-sm:justify-center max-sm:px-0 sm:w-72"
            >
              <Search className="size-4 shrink-0 text-ink-2" strokeWidth={1.75} aria-hidden />
              <span className="hidden flex-1 truncate text-left sm:block">Buscar mascota o dueño…</span>
              <kbd className="hidden rounded-full bg-sunken px-2 py-0.5 text-[11px] font-medium text-ink-3 sm:block">{mac ? "⌘ K" : "Ctrl K"}</kbd>
            </button>
            <DropdownMenu open={newOpen} onOpenChange={setNewOpen}>
              <DropdownTrigger asChild>
                <Button variant="night" aria-keyshortcuts="N" aria-label="Nuevo" className="max-sm:w-10 max-sm:px-0">
                  <Plus className="size-4" aria-hidden />
                  <span className="max-sm:hidden">Nuevo</span>
                  <kbd className="ml-1 hidden rounded-full bg-white/15 px-1.5 text-[11px] font-medium text-night-fg-2 sm:block">N</kbd>
                </Button>
              </DropdownTrigger>
              <DropdownContent>
                {NEW_ITEMS.filter((i) => !("hospital" in i && i.hospital) || props.canHospitalize).map(({ label, href, icon: Icon }) => (
                  <DropdownItem
                    key={label}
                    onSelect={() => {
                      if (href) return router.push(href);
                      // Espera a que el menú termine de cerrarse y devolver el foco.
                      setTimeout(() => { setPaletteMode("pick-pet"); setSearchOpen(true); }, 60);
                    }}
                  >
                    <Icon aria-hidden /> {label}
                  </DropdownItem>
                ))}
              </DropdownContent>
            </DropdownMenu>
            <UserMenu userName={userName} roleLabel={roleLabel} isAdmin={props.isAdmin} logoutAction={logoutAction} />
          </div>
          </div>
        </header>
        <main id="contenido" tabIndex={-1} className="mx-auto w-full max-w-[1240px] px-4 pb-20 pt-7 outline-none sm:px-8 sm:pt-9">{children}</main>
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent title="Menú" side="left" hideTitle className="w-[284px]">
          <SidebarContent {...sidebarProps} waitingCount={waitingCount} onNavigate={() => setOpen(false)} />
        </DialogContent>
      </Dialog>
      <CommandPalette open={searchOpen} onOpenChange={setSearchOpen} mode={paletteMode} onModeChange={setPaletteMode} />
    </div>
  );
}

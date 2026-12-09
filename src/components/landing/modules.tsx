"use client";

import { AnimatePresence, motion } from "motion/react";
import { useRef, useState } from "react";
import Image from "next/image";
import { BedDouble, ChartColumn, Check, Plus, Smartphone, Stethoscope, ShoppingCart, Wallet, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/format";
import { FadeIn } from "./bits/fade-in";
import { travel, useMotionPreference } from "./bits/motion-preference";
import { Container, SHOT_ASPECT, Sheet, SheetHeader, ShotPicture } from "./sheet";

/** `phone`: captura de celular (780×1688), se muestra como teléfono centrado dentro del marco. */
type Shot = { label: string; src: string; alt: string; path: string; phone?: boolean };
type Area = {
  id: string;
  tab: string;
  Icon: LucideIcon;
  title: string;
  lead: string;
  bullets: string[];
  shots: Shot[];
};

const AREAS: Area[] = [
  {
    id: "atencion",
    tab: "Atención",
    Icon: Stethoscope,
    title: "De la puerta al consultorio, sin papelitos.",
    lead: "Historia clínica, agenda y sala de espera hablan entre sí: el turno llega, se anuncia y la atención queda en la ficha.",
    bullets: [
      "Historia clínica completa: eventos, adjuntos, peso con gráfico, línea de tiempo y versión para imprimir.",
      "Agenda por profesional, día, semana o lista, con tipos de servicio y horarios propios.",
      "Aviso del turno por email: el dueño lo confirma o lo cancela con un clic.",
      "Sala de espera por servicio, con urgencias primero, mensajes entre recepción y consultorio y pantalla para la TV.",
    ],
    shots: [
      { label: "Historia clínica", src: "/images/screens/panel-ficha.webp", alt: "Ficha de una mascota en el panel: datos, línea de tiempo de eventos y recordatorios", path: "huella.app/panel/mascotas" },
      { label: "Agenda", src: "/images/screens/panel-agenda.webp", alt: "Agenda del día en el panel con los turnos de la clínica", path: "huella.app/panel/agenda" },
      { label: "Sala de espera", src: "/images/screens/panel-sala.webp", alt: "Tablero de la sala de espera por servicio, con tiempos de espera, una urgencia y mensajes", path: "huella.app/panel/sala" },
    ],
  },
  {
    id: "internacion",
    tab: "Internación y guardería",
    Icon: BedDouble,
    title: "Cada internado, con su plan y su curva.",
    lead: "Quién está en qué jaula, qué dosis toca y cómo viene evolucionando. Todo lo aplicado va directo a la cuenta del cliente.",
    bullets: [
      "Mapa de jaulas con internación, aislamiento y guardería.",
      "Evolución con signos vitales y curva de temperatura.",
      "Plan de dosis con las atrasadas marcadas, para darlas, cargarlas u omitirlas.",
      "Epicrisis imprimible o por email, y calendario de reservas para la guardería.",
    ],
    shots: [
      { label: "Tablero", src: "/images/screens/panel-internacion.webp", alt: "Tablero de internación con el mapa de jaulas, un paciente con sus signos vitales y las dosis de hoy", path: "huella.app/panel/internacion" },
      { label: "Paciente internado", src: "/images/screens/panel-internacion-detalle.webp", alt: "Detalle de una internación: diagnóstico, dosis pendiente atrasada y curva de signos vitales", path: "huella.app/panel/internacion/…" },
    ],
  },
  {
    id: "ventas",
    tab: "Ventas e inventario",
    Icon: ShoppingCart,
    title: "El mostrador y el petshop, en la misma pantalla.",
    lead: "Vendé un alimento, cobrá una consulta o armá un presupuesto. El stock se descuenta solo y avisa cuando queda poco.",
    bullets: [
      "Punto de venta con lector de código de barras, descuentos y varios medios de pago por comprobante.",
      "Presupuestos y pedidos, y comprobantes para imprimir.",
      "Productos y servicios con stock, kardex y alertas de stock mínimo.",
      "Compras a proveedores que actualizan costo y stock.",
    ],
    shots: [
      { label: "Punto de venta", src: "/images/screens/panel-venta.webp", alt: "Pantalla de nueva venta con tres ítems en el carrito, total a cobrar y medios de pago", path: "huella.app/panel/ventas/nueva" },
      { label: "Inventario", src: "/images/screens/panel-inventario.webp", alt: "Catálogo de inventario con productos y servicios, precios, costos, márgenes y stock", path: "huella.app/panel/inventario" },
    ],
  },
  {
    id: "caja",
    tab: "Caja y cuentas",
    Icon: Wallet,
    title: "Cuánto entró, cuánto salió y cuánto te deben.",
    lead: "La plata de la clínica ordenada: cobros, egresos y cuentas corrientes con la deuda a la vista.",
    bullets: [
      "Cobros por medio de pago y egresos por concepto.",
      "Cierre de caja diario.",
      "Cuentas corrientes de clientes y de proveedores, con la deuda por antigüedad y el ranking de deudores.",
      "Resumen financiero con la posición económica del período.",
    ],
    shots: [
      { label: "Resumen", src: "/images/screens/panel-caja.webp", alt: "Resumen de caja con la posición económica, lo que se cobra, lo que se paga y el stock a costo", path: "huella.app/panel/caja" },
      { label: "Cuentas corrientes", src: "/images/screens/panel-cuentas.webp", alt: "Cuentas corrientes de clientes con la deuda por antigüedad y el ranking de deudores", path: "huella.app/panel/caja/cuentas" },
    ],
  },
  {
    id: "estadisticas",
    tab: "Estadísticas",
    Icon: ChartColumn,
    title: "Los números de la clínica, sin armar planillas.",
    lead: "Cómo crece la clínica, qué se vende, quién se atrasó con las vacunas. Y si querés más, lo bajás a Excel.",
    bullets: [
      "Indicadores de clientes, pacientes, visitas, vacunas vencidas, ventas y productos más vendidos.",
      "Reportes listos: bitácora de visitas, clientes sin actividad, deuda por antigüedad, ventas por rubro y vencidos.",
      "Exportación a CSV (se abre directo en Excel) y versión para imprimir.",
      "Análisis tipo tabla dinámica: elegís filas, columnas y medida.",
    ],
    shots: [
      { label: "Indicadores", src: "/images/screens/panel-estadisticas.webp", alt: "Indicadores de la clínica: clientes activos, pacientes por zona y gráficos de visitas por mes", path: "huella.app/panel/estadisticas" },
      { label: "Reportes", src: "/images/screens/panel-reportes.webp", alt: "Reporte de bitácora de visitas con filtros y botón para exportar a CSV", path: "huella.app/panel/estadisticas" },
      { label: "Análisis", src: "/images/screens/panel-analisis.webp", alt: "Tabla dinámica de ventas por rubro y mes con mapa de calor", path: "huella.app/panel/estadisticas" },
    ],
  },
  {
    id: "portal",
    tab: "Portal de los dueños",
    Icon: Smartphone,
    title: "Los dueños ven todo desde el celular.",
    lead: "Cada dueño tiene su portal con sus mascotas y lo que les toca. Menos llamadas para preguntar y más turnos pedidos a tiempo.",
    bullets: [
      "Cada mascota con su historial y la fecha de la próxima vacuna o desparasitación.",
      "El aviso le llega por WhatsApp o email unos días antes del vencimiento.",
      "Un botón para escribirle a la clínica y pedir turno.",
      "Entra con un enlace que le manda la clínica: sin contraseña y sin instalar nada.",
    ],
    shots: [
      { label: "Portal", src: "/images/screens/portal-movil.webp", alt: "Portal de una dueña en el celular: sus mascotas, si están al día y un botón para escribirle a la clínica", path: "huella.app/c/san-roque/portal", phone: true },
    ],
  },
];

/** Los cuatro pasos que pasan solos (DESIGN.md §12): una tira corta arriba de las áreas. */
const FLOW = [
  { title: "Registrás la vacuna", text: "Elegís la vacuna y la fecha en la ficha. Son dos toques." },
  { title: "Huella agenda la próxima", text: "Según el plan sanitario de tu clínica, la fecha queda calculada." },
  { title: "Le avisa al dueño", text: "Unos días antes, por WhatsApp o email, con el mensaje ya escrito." },
  { title: "El dueño pide turno", text: "Lo ve en su portal, con un botón para escribirle a la clínica." },
];

/** Marco de vidrio con la captura activa; al cambiar, la nueva se funde sobre la anterior. */
function Frame({ shot }: { shot: Shot }) {
  const pref = useMotionPreference();
  return (
    <div className="glass rounded-[24px] bg-white/60 p-1.5 sm:rounded-[30px] sm:p-2">
      <div className="hidden items-center gap-1.5 px-3 pb-2 pt-1.5 sm:flex sm:px-3.5" aria-hidden>
        <span className="size-2.5 rounded-full bg-line-strong" />
        <span className="size-2.5 rounded-full bg-line-strong" />
        <span className="size-2.5 rounded-full bg-line-strong" />
        <span className="ml-2 truncate rounded-full border border-edge bg-field px-3 py-0.5 text-[11.5px] text-ink-2">{shot.path}</span>
      </div>
      <div className={cn("relative overflow-hidden rounded-[18px] bg-surface-solid ring-1 ring-line sm:rounded-[22px]", SHOT_ASPECT)}>
        <AnimatePresence initial={false}>
          <motion.div
            key={shot.src}
            className="absolute inset-0"
            initial={{ opacity: 0, scale: pref === "reduced" ? 1 : 1.012 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, transition: { duration: 0.2 } }}
            transition={{ duration: 0.32, ease: [0.23, 1, 0.32, 1] }}
          >
            {shot.phone ? (
              <div className="absolute inset-0 grid place-items-center bg-brand-100 p-4 sm:p-6">
                <Image
                  src={shot.src}
                  alt={shot.alt}
                  width={780}
                  height={1688}
                  sizes="(min-width:640px) 260px, 70vw"
                  className="h-full w-auto rounded-[24px] shadow-[0_20px_40px_-20px_rgb(15_23_42/0.45)] ring-1 ring-line sm:rounded-[28px]"
                />
              </div>
            ) : (
              <ShotPicture src={shot.src} alt={shot.alt} sizes="(min-width:1024px) 720px, 92vw" />
            )}
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
}

export function Modules() {
  const pref = useMotionPreference();
  const [active, setActive] = useState(0);
  const [shotIdx, setShotIdx] = useState<Record<string, number>>({});
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const area = AREAS[active];
  const shot = area.shots[Math.min(shotIdx[area.id] ?? 0, area.shots.length - 1)];

  function select(i: number, focus = false) {
    setActive(i);
    if (focus) tabRefs.current[i]?.focus();
  }

  function onKeyDown(e: React.KeyboardEvent) {
    const last = AREAS.length - 1;
    let next: number | null = null;
    if (e.key === "ArrowRight" || e.key === "ArrowDown") next = active === last ? 0 : active + 1;
    else if (e.key === "ArrowLeft" || e.key === "ArrowUp") next = active === 0 ? last : active - 1;
    else if (e.key === "Home") next = 0;
    else if (e.key === "End") next = last;
    if (next === null) return;
    e.preventDefault();
    select(next, true);
  }

  return (
    <Sheet tone="stage" id="producto" labelledBy="producto-titulo">
      <Container>
        <SheetHeader id="producto-titulo" eyebrow="Cómo funciona" title="Registrás una vacuna." muted="Huella se acuerda del resto.">
          Y ordena la clínica entera: atención, internación, mostrador, caja, números y el portal de los dueños, con los mismos datos de punta a punta.
        </SheetHeader>

        <ol className="mt-10 grid grid-cols-1 gap-2 sm:mt-12 sm:grid-cols-2 lg:grid-cols-4">
          {FLOW.map((f, i) => (
            <FadeIn as="li" key={f.title} delay={i * 0.06} className="flex gap-3 rounded-[22px] bg-white/60 p-4 ring-1 ring-edge">
              <span className="grid size-8 shrink-0 place-items-center rounded-full bg-night font-display text-[14px] font-semibold text-night-fg" aria-hidden>
                {i + 1}
              </span>
              <div>
                <h3 className="text-[16px] font-semibold leading-snug tracking-[-0.01em] text-ink">
                  <span className="sr-only">Paso {i + 1}: </span>
                  {f.title}
                </h3>
                <p className="mt-1 text-[14px] leading-snug text-ink-2">{f.text}</p>
              </div>
            </FadeIn>
          ))}
        </ol>

        <h3 className="mt-14 text-[22px] font-medium tracking-[-0.03em] text-ink sm:mt-16 sm:text-[26px]">
          Todo Huella, por área
          <span className="hidden text-ink-3 sm:inline">: elegí una y mirá el panel real, con datos de ejemplo.</span>
        </h3>

        {/* En el celular: un desplegable por área, solo texto (las capturas del panel no se leen en una pantalla chica) */}
        <div className="mt-5 space-y-2 sm:hidden">
          {AREAS.map((a) => (
            <details key={a.id} className="faq-item group glass rounded-[24px] transition-colors duration-300 open:bg-white/85">
              <summary className="flex cursor-pointer items-center gap-3 rounded-[24px] p-3 text-[17px] font-semibold tracking-[-0.01em]">
                <span className="grid size-10 shrink-0 place-items-center rounded-full bg-night text-night-fg" aria-hidden>
                  <a.Icon className="size-[18px]" strokeWidth={1.75} />
                </span>
                <span className="flex-1">{a.tab}</span>
                <span className="pill-white grid size-10 shrink-0 place-items-center rounded-full text-ink transition-[transform,background-color,color] duration-300 ease-[var(--ease-out)] group-open:rotate-45 group-open:bg-night group-open:text-night-fg">
                  <Plus className="size-4" strokeWidth={1.75} aria-hidden />
                </span>
              </summary>
              <div className="px-5 pb-6 pt-2">
                <h3 className="text-[20px] font-medium leading-tight tracking-[-0.03em] text-ink">{a.title}</h3>
                <p className="mt-2 text-[15px] leading-relaxed text-ink-2">{a.lead}</p>
                <ul className="mt-4 space-y-3">
                  {a.bullets.map((b) => (
                    <li key={b} className="flex gap-3 text-[14.5px] leading-relaxed text-ink">
                      <span className="pill-white mt-0.5 grid size-6 shrink-0 place-items-center rounded-full" aria-hidden>
                        <Check className="size-3.5" strokeWidth={2.25} />
                      </span>
                      <span>{b}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </details>
          ))}
        </div>

        {/* Desde sm: pestañas por área con el panel real */}
        <div className="hidden sm:block">

          {/* Selector: pista hundida con la opción activa en tinta. En mobile se desliza dentro de su caja, sin ensanchar la página */}
          <div className="mt-6 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            <div
              role="tablist"
              aria-label="Áreas de Huella"
              onKeyDown={onKeyDown}
              className="inline-flex gap-1 rounded-full bg-sunken p-1"
            >
              {AREAS.map((a, i) => {
                const on = i === active;
                return (
                  <button
                    key={a.id}
                    ref={(el) => { tabRefs.current[i] = el; }}
                    type="button"
                    role="tab"
                    id={`modulo-tab-${a.id}`}
                    aria-selected={on}
                    aria-controls="modulo-panel"
                    tabIndex={on ? 0 : -1}
                    onClick={() => select(i)}
                    className={cn(
                      "flex h-11 shrink-0 items-center gap-2 whitespace-nowrap rounded-full px-4 text-[14px] font-medium transition-[background-color,color,transform] duration-200 ease-[var(--ease-out)] active:scale-[0.97] sm:px-5 sm:text-[15px]",
                      on ? "bg-night text-night-fg" : "text-ink-2 hover:bg-white/70 hover:text-ink",
                    )}
                  >
                    <a.Icon className="size-4" strokeWidth={1.75} aria-hidden />
                    {a.tab}
                  </button>
                );
              })}
            </div>
          </div>

          <div
            role="tabpanel"
            id="modulo-panel"
            tabIndex={0}
            aria-labelledby={`modulo-tab-${area.id}`}
            className="mt-8 grid grid-cols-1 gap-8 rounded-card lg:mt-12 lg:grid-cols-[0.78fr_1.22fr] lg:gap-14"
          >
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={area.id}
                initial={{ opacity: 0, y: travel(pref, 10) }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, transition: { duration: 0.12 } }}
                transition={{ duration: 0.28, ease: [0.23, 1, 0.32, 1] }}
                className="lg:pt-4"
              >
                <h3 className="text-[28px] font-medium leading-[1.06] tracking-[-0.035em] text-ink sm:text-[36px]">{area.title}</h3>
                <p className="mt-4 max-w-md text-[15px] leading-relaxed text-ink-2 sm:text-[16px]">{area.lead}</p>
                <ul className="mt-7 space-y-3.5">
                  {area.bullets.map((b) => (
                    <li key={b} className="flex gap-3 text-[14.5px] leading-relaxed text-ink sm:text-[15px]">
                      <span className="pill-white mt-0.5 grid size-6 shrink-0 place-items-center rounded-full" aria-hidden>
                        <Check className="size-3.5" strokeWidth={2.25} />
                      </span>
                      <span>{b}</span>
                    </li>
                  ))}
                </ul>
              </motion.div>
            </AnimatePresence>

            <div className="min-w-0">
              <Frame shot={shot} />
              <div role="group" aria-label={`Pantallas de ${area.tab}`} className="mt-4 flex flex-wrap gap-2">
                {area.shots.map((s, k) => {
                  const on = s.src === shot.src;
                  return (
                    <button
                      key={s.src}
                      type="button"
                      aria-pressed={on}
                      onClick={() => setShotIdx((v) => ({ ...v, [area.id]: k }))}
                      className={cn(
                        "h-9 rounded-full px-4 text-[13.5px] font-medium transition-[background-color,color,transform] duration-200 ease-[var(--ease-out)] active:scale-[0.97]",
                        on ? "bg-night text-night-fg" : "pill-white text-ink-2 hover:bg-white hover:text-ink",
                      )}
                    >
                      {s.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </Container>
    </Sheet>
  );
}

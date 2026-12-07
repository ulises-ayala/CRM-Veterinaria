"use client";

/*
 * Lista animada de actividad. Idea tomada de AnimatedList de React Bits (https://reactbits.dev · MIT + Commons Clause),
 * reescrita con `motion`: llega un aviso nuevo arriba y empuja a los demás; el más viejo se desvanece.
 */
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { Banknote, Bell, BedDouble, CalendarCheck, DoorOpen, Eye, MessageCircle, ShoppingCart, Syringe, type LucideIcon } from "lucide-react";
import { PetPhoto } from "@/components/ui/pet-photo";
import { petPhotoPath } from "@/lib/assets";
import { cn } from "@/lib/format";
import { travel, useMotionPreference, usePlayback } from "./bits/motion-preference";

type Item = { Icon: LucideIcon; pet?: string; species?: string; title: string; sub: string; time: string };

const ITEMS: Item[] = [
  { Icon: Bell, pet: "Luna", species: "DOG", title: "Recordatorio enviado a Carolina", sub: "Luna · antirrábica", time: "ahora" },
  { Icon: CalendarCheck, pet: "Olivia", species: "CAT", title: "Martín confirmó el turno de las 11:00", sub: "Olivia · control anual", time: "ahora" },
  { Icon: Syringe, pet: "Thor", species: "DOG", title: "Vacuna registrada", sub: "Thor · séxtuple", time: "ahora" },
  { Icon: Eye, pet: "Mora", species: "CAT", title: "Florencia abrió el portal", sub: "Mora · próxima: desparasitación", time: "ahora" },
  { Icon: BedDouble, pet: "Thor", species: "DOG", title: "Thor internado · dosis de las 16:00 dada", sub: "Internación · Aislamiento 1", time: "ahora" },
  { Icon: ShoppingCart, pet: "Lola", species: "DOG", title: "Venta #214 cobrada · $ 38.500", sub: "Lola · alimento y baño", time: "ahora" },
  { Icon: DoorOpen, pet: "Mora", species: "CAT", title: "Mora pasó a consultorio", sub: "Sala de espera · Consulta general", time: "ahora" },
  { Icon: Banknote, title: "Cierre de caja: todo cuadra", sub: "Caja diaria · efectivo y transferencias", time: "ahora" },
  { Icon: MessageCircle, pet: "Luna", species: "DOG", title: "Carolina pidió turno por WhatsApp", sub: "Luna · sábado a la mañana", time: "ahora" },
];

const VISIBLE = 3;
const ROW = 64; // alto fijo de cada fila (px) para reservar el espacio y no mover el layout
const GAP = 8;
const INTERVAL = 2600;

function Row({ item }: { item: Item }) {
  const { Icon } = item;
  return (
    <div className="soft-card flex h-full items-center gap-3 rounded-card px-3">
      {item.pet && item.species ? (
        <span className="relative shrink-0">
          <PetPhoto species={item.species} photoUrl={petPhotoPath(item.pet)} size="sm" />
          <span className="absolute -bottom-1 -right-1 grid size-[18px] place-items-center rounded-full bg-brand text-brand-fg ring-2 ring-surface">
            <Icon className="size-2.5" strokeWidth={2.6} aria-hidden />
          </span>
        </span>
      ) : (
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-night text-brand">
          <Icon className="size-[18px]" strokeWidth={2.2} aria-hidden />
        </span>
      )}
      <div className="min-w-0 flex-1">
        <p className="truncate text-[13.5px] font-semibold leading-snug text-ink">{item.title}</p>
        <p className="truncate text-[12px] text-ink-2">{item.sub}</p>
      </div>
      <span className="shrink-0 text-[11px] text-ink-3">{item.time}</span>
    </div>
  );
}

/** Actividad de la clínica en vivo: avisos, turnos y vacunas que van entrando. Decorativa (aria-hidden). */
export function LiveFeed({ className }: { className?: string }) {
  const pref = useMotionPreference();
  const ref = useRef<HTMLDivElement>(null);
  const { playing } = usePlayback(ref, { pauseOnInteract: false, threshold: 0.2 });
  // `n` = contador de avisos llegados; se ven los últimos VISIBLE (el más nuevo arriba)
  const [n, setN] = useState(VISIBLE - 1);

  useEffect(() => {
    if (!playing) return;
    const id = setInterval(() => setN((v) => v + 1), INTERVAL);
    return () => clearInterval(id);
  }, [playing]);

  const shown = Array.from({ length: VISIBLE }, (_, k) => n - k);
  const full = pref === "full";

  return (
    <div ref={ref} className={cn("relative", className)} style={{ height: ROW * VISIBLE + GAP * (VISIBLE - 1) }} aria-hidden>
      <AnimatePresence initial={false}>
        {shown.map((id, k) => (
          <motion.div
            key={id}
            className="absolute inset-x-0 top-0"
            style={{ height: ROW }}
            initial={{ opacity: 0, y: travel(pref, -14) }}
            animate={{ opacity: k === VISIBLE - 1 ? 0.85 : 1, y: k * (ROW + GAP) }}
            exit={{ opacity: 0, transition: { duration: 0.3 } }}
            transition={{
              opacity: { duration: 0.45, ease: "easeOut" },
              // Con movimiento reducido las filas no se deslizan: cambian de lugar al instante mientras se funden
              y: full ? { duration: 0.5, ease: [0.23, 1, 0.32, 1] } : { duration: 0 },
            }}
          >
            <Row item={ITEMS[((id % ITEMS.length) + ITEMS.length) % ITEMS.length]} />
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}

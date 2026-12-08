"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/format";
import { Container, Sheet, SheetHeader, ShotFrame } from "./sheet";

const STEPS = [
  { title: "Una ficha clara por mascota", text: "Foto, línea de tiempo, peso, dueño y recordatorios en una sola pantalla. Sin revolver carpetas.", src: "/images/screens/panel-ficha.webp", alt: "Ficha de Bruno en el panel: datos, línea de tiempo de eventos y recordatorios" },
  { title: "A quién avisar, con un toque", text: "Los vencidos y los de esta semana, ordenados. El mensaje de WhatsApp sale escrito: solo apretás enviar.", src: "/images/screens/panel-recordatorios.webp", alt: "Lista de recordatorios del panel, ordenados por urgencia, con botón de WhatsApp" },
  { title: "La agenda del día de un vistazo", text: "Turnos, estados y mascotas con su foto. Sabés quién viene antes de que cruce la puerta.", src: "/images/screens/panel-agenda.webp", alt: "Agenda del día en el panel con los turnos de la clínica" },
  { title: "Todo el día en una pantalla", text: "Al entrar ves el próximo turno y a quién hay que avisar hoy. Nada que buscar.", src: "/images/screens/panel-inicio.webp", alt: "Pantalla de inicio del panel con la agenda de hoy y los avisos pendientes" },
];

export function ClinicStory() {
  const [active, setActive] = useState(0);
  const refs = useRef<Array<HTMLLIElement | null>>([]);

  useEffect(() => {
    if (typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) setActive(Number((e.target as HTMLElement).dataset.i));
        }
      },
      { rootMargin: "-45% 0px -45% 0px", threshold: 0 },
    );
    refs.current.forEach((el) => el && io.observe(el));
    return () => io.disconnect();
  }, []);

  return (
    <Sheet id="para-la-clinica" labelledBy="clinica-titulo">
      <Container>
        <SheetHeader id="clinica-titulo" eyebrow="Para la clínica" title="Una recepción" muted="que no se olvida de nadie.">
          El día a día del mostrador, de cerca: poco que tocar, mucho que ver. Estas son pantallas reales de Huella con datos de ejemplo.
        </SheetHeader>

        <div className="mt-12 grid grid-cols-1 gap-8 lg:mt-20 lg:grid-cols-[0.8fr_1.2fr] lg:gap-14">
          <ol className="relative lg:pb-[10vh]">
            {STEPS.map((s, i) => (
              <li
                key={s.title}
                ref={(el) => { refs.current[i] = el; }}
                data-i={i}
                className="relative py-6 lg:flex lg:min-h-[42vh] lg:flex-col lg:justify-center lg:py-0"
              >
                <div
                  className={cn(
                    "rounded-[28px] p-5 transition-[background-color,border-color] duration-300 motion-reduce:transition-none sm:p-6 lg:border lg:border-transparent",
                    active === i && "lg:glass",
                  )}
                >
                  <p className="flex items-center gap-3">
                    <span
                      className={cn(
                        "display-num grid size-9 place-items-center rounded-full text-[15px] transition-colors duration-300",
                        active === i ? "bg-night text-night-fg" : "pill-white text-ink-2",
                      )}
                    >
                      {i + 1}
                    </span>
                  </p>
                  <h3 className={cn("mt-4 text-[26px] font-medium leading-[1.06] tracking-[-0.035em] transition-colors duration-300 sm:text-[30px]", active === i ? "text-ink" : "text-ink lg:text-ink-3")}>{s.title}</h3>
                  <p className="mt-3 max-w-md text-[15px] leading-relaxed text-ink-2 sm:text-[16px]">{s.text}</p>
                </div>
                <div className="mt-5 lg:hidden">
                  <ShotFrame shots={[{ src: s.src, alt: s.alt }]} sizes="92vw" />
                </div>
              </li>
            ))}
          </ol>

          <div className="hidden lg:block">
            {/* Un marco con todas las capturas apiladas: cambia la visible con un fundido */}
            <div className="sticky top-28">
              <ShotFrame shots={STEPS.map((s) => ({ src: s.src, alt: s.alt }))} active={active} sizes="680px" />
            </div>
          </div>
        </div>
      </Container>
    </Sheet>
  );
}

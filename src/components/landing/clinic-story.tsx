"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/format";
import { Container, Sheet, SheetHeader } from "./sheet";

const STEPS = [
  { title: "Una ficha clara por mascota", text: "Foto, línea de tiempo, peso, dueño y recordatorios en una sola pantalla. Sin revolver carpetas.", src: "/images/product/panel-ficha.webp", alt: "Ficha de Bruno en el panel: datos, línea de tiempo de eventos y recordatorios" },
  { title: "A quién avisar, con un toque", text: "Los vencidos y los de esta semana, ordenados. El mensaje de WhatsApp sale escrito: solo apretás enviar.", src: "/images/product/panel-recordatorios.webp", alt: "Lista de recordatorios del panel, ordenados por urgencia, con botón de WhatsApp" },
  { title: "La agenda del día de un vistazo", text: "Turnos, estados y mascotas con su foto. Sabés quién viene antes de que cruce la puerta.", src: "/images/product/panel-agenda.webp", alt: "Agenda del día en el panel con los turnos de la clínica" },
  { title: "Todo el día en una pantalla", text: "Al entrar ves el próximo turno y a quién hay que avisar hoy. Nada que buscar.", src: "/images/product/panel-inicio.webp", alt: "Pantalla de inicio del panel con la agenda de hoy y los avisos pendientes" },
];

/** Marco de navegador con una captura real del panel. */
function BrowserFrame({ src, alt, priority }: { src: string; alt: string; priority?: boolean }) {
  return (
    <div className="overflow-hidden rounded-card border border-white/15 bg-night-2">
      <div className="flex items-center gap-1.5 border-b border-white/10 px-3.5 py-2.5" aria-hidden>
        <span className="size-2.5 rounded-full bg-white/20" />
        <span className="size-2.5 rounded-full bg-white/20" />
        <span className="size-2.5 rounded-full bg-white/20" />
        <span className="ml-3 truncate rounded-md bg-white/10 px-3 py-0.5 text-[11px] text-night-fg-2">huella.app/panel</span>
      </div>
      <div className="relative aspect-[2720/1700]">
        <Image src={src} alt={alt} fill sizes="(min-width:1024px) 640px, 92vw" priority={priority} className="object-cover object-top" />
      </div>
    </div>
  );
}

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
    <Sheet tone="night" id="para-la-clinica" labelledBy="clinica-titulo">
      <Container>
        <SheetHeader id="clinica-titulo" dark eyebrow="Para la clínica" title="Una recepción que no se olvida de nadie.">
          El día a día del mostrador, de cerca: poco que tocar, mucho que ver. Estas son pantallas reales de Huella con datos de ejemplo.
        </SheetHeader>

        <div className="mt-14 grid grid-cols-1 gap-10 lg:mt-20 lg:grid-cols-[0.8fr_1.2fr] lg:gap-14">
          <ol className="relative border-l border-white/15 lg:pb-[10vh]">
            {STEPS.map((s, i) => (
              <li
                key={s.title}
                ref={(el) => { refs.current[i] = el; }}
                data-i={i}
                className="relative py-8 pl-6 sm:pl-8 lg:flex lg:min-h-[40vh] lg:flex-col lg:justify-center lg:py-0"
              >
                <span aria-hidden className={cn("absolute -left-px top-1/2 hidden h-10 w-[3px] -translate-y-1/2 rounded-full bg-brand transition-opacity duration-300 lg:block", active === i ? "opacity-100" : "opacity-0")} />
                <div className={cn("transition-opacity duration-300 motion-reduce:transition-none lg:opacity-40", active === i && "lg:opacity-100")}>
                  <p className="display-num text-[15px] text-brand">0{i + 1}</p>
                  <h3 className="mt-2 text-[26px] leading-[1.05] tracking-[-0.04em] text-night-fg sm:text-[32px]">{s.title}</h3>
                  <p className="mt-3 max-w-md text-[15px] leading-relaxed text-night-fg-2 sm:text-[16px]">{s.text}</p>
                </div>
                <div className="mt-6 lg:hidden">
                  <BrowserFrame src={s.src} alt={s.alt} />
                </div>
              </li>
            ))}
          </ol>

          <div className="hidden lg:block">
            <div className="sticky top-28">
              <div className="relative">
                {/* Un marco con todas las capturas apiladas: cambia la visible con un fundido */}
                <div className="overflow-hidden rounded-card border border-white/15 bg-night-2">
                  <div className="flex items-center gap-1.5 border-b border-white/10 px-3.5 py-2.5" aria-hidden>
                    <span className="size-2.5 rounded-full bg-white/20" />
                    <span className="size-2.5 rounded-full bg-white/20" />
                    <span className="size-2.5 rounded-full bg-white/20" />
                    <span className="ml-3 truncate rounded-md bg-white/10 px-3 py-0.5 text-[11px] text-night-fg-2">huella.app/panel</span>
                  </div>
                  <div className="relative aspect-[2720/1700]">
                    {STEPS.map((s, i) => (
                      <Image
                        key={s.src}
                        src={s.src}
                        alt={s.alt}
                        fill
                        sizes="640px"
                        aria-hidden={active !== i}
                       
                        className={cn("object-cover object-top transition-[opacity,transform] duration-500 ease-[var(--ease-out)] motion-reduce:transition-none", active === i ? "scale-100 opacity-100" : "scale-[1.015] opacity-0")}
                      />
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </Container>
    </Sheet>
  );
}

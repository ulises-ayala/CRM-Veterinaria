"use client";

import { useEffect, useRef, useState } from "react";
import { PanelMock, ReminderListMock } from "@/components/portal/landing-mocks";
import { cn } from "@/lib/format";
import { PetFileMock, PlanMock, SendMock } from "./mocks";
import { Container, Sheet, SheetHeader } from "./sheet";

const STEPS = [
  { title: "Una ficha clara por mascota", text: "Foto, línea de tiempo de eventos, peso, dueños y recordatorios. Todo lo de Luna en una sola pantalla, sin revolver carpetas." },
  { title: "El plan sanitario hace el resto", text: "Definís las vacunas y controles de tu clínica y cada cuánto se repiten. Registrás una y la próxima queda agendada sola." },
  { title: "A quién avisar, con un toque", text: "Los vencidos y los de esta semana, ordenados. El mensaje de WhatsApp sale escrito: solo apretás enviar." },
  { title: "La agenda del día de un vistazo", text: "Turnos, estados y mascotas con su foto. Sabés quién viene antes de que cruce la puerta." },
];

function Mock({ i, className }: { i: number; className?: string }) {
  return <div className="text-ink"><MockInner i={i} className={className} /></div>;
}

function MockInner({ i, className }: { i: number; className?: string }) {
  if (i === 0) return <PetFileMock className={className} />;
  if (i === 1) return <PlanMock className={className} />;
  if (i === 2) return (
    <div className={cn("space-y-3", className)}>
      <ReminderListMock />
      <SendMock />
    </div>
  );
  return <PanelMock className={className} />;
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
        <SheetHeader id="clinica-titulo" dark title="Una recepción que no se olvida de nadie.">
          Pensado para el mostrador: poco que tocar, mucho que ver. Lo que hacés entre consulta y consulta queda registrado y Huella se ocupa de lo que viene.
        </SheetHeader>

        <div className="mt-16 grid grid-cols-1 gap-10 lg:mt-24 lg:grid-cols-[1fr_1.15fr] lg:gap-16">
          <ol className="relative border-l border-white/15 lg:pb-[20vh]">
            {STEPS.map((s, i) => (
              <li
                key={s.title}
                ref={(el) => { refs.current[i] = el; }}
                data-i={i}
                className="story-step relative py-8 pl-6 sm:pl-8 lg:flex lg:min-h-[62vh] lg:flex-col lg:justify-center lg:py-0"
              >
                <span aria-hidden className={cn("absolute -left-px top-1/2 hidden h-10 w-[3px] -translate-y-1/2 rounded-full bg-brand transition-opacity duration-300 lg:block", active === i ? "opacity-100" : "opacity-0")} />
                <div className={cn("transition-opacity duration-300 lg:opacity-35", active === i && "lg:opacity-100")}>
                  <p className="display-num text-[15px] text-brand">0{i + 1}</p>
                  <h3 className="mt-2 text-[28px] leading-[1.02] tracking-[-0.04em] text-night-fg sm:text-[36px]">{s.title}</h3>
                  <p className="mt-3 max-w-md text-[15px] leading-relaxed text-night-fg-2 sm:text-[16px]">{s.text}</p>
                </div>
                {/* Mobile: sin sticky, cada paso trae su mock */}
                <div className="mt-6 lg:hidden">
                  <Mock i={i} />
                </div>
              </li>
            ))}
          </ol>

          <div className="hidden lg:block">
            <div className="sticky top-24 h-[min(640px,calc(100svh-8rem))]">
              <div className="relative h-full overflow-hidden rounded-[32px] border border-white/10 bg-night-2 p-8">
                <span aria-hidden className="absolute -right-24 -top-24 size-80 rounded-full bg-brand/20 blur-3xl" />
                {STEPS.map((s, i) => (
                  <div
                    key={s.title}
                    data-active={active === i}
                    aria-hidden={active !== i}
                    className="story-mock absolute inset-0 grid place-items-center p-8 data-[active=false]:opacity-0"
                  >
                    <Mock i={i} className="w-full max-w-[560px]" />
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </Container>
    </Sheet>
  );
}

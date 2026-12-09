import { ArrowRight, BellRing, ClipboardList, PawPrint, type LucideIcon } from "lucide-react";
import { FadeIn } from "./bits/fade-in";
import { Container, Sheet, SheetHeader } from "./sheet";

const STEPS: { title: string; text: string; Icon: LucideIcon }[] = [
  { title: "Cargá tu clínica", text: "Datos, horarios, plan sanitario y precios. Queda lista en unos minutos.", Icon: ClipboardList },
  { title: "Sumá a tus pacientes", text: "Dueño, mascota y lo que ya tiene aplicado. Huella calcula las próximas fechas por vos.", Icon: PawPrint },
  { title: "Avisá con un toque", text: "Cuando se acerca una fecha, el mensaje sale escrito. Vos solo apretás enviar.", Icon: BellRing },
];

/** Para empezar: tres tarjetas cortas, numeradas, con un ícono cada una. */
export function Steps() {
  return (
    <Sheet id="empezar" labelledBy="empezar-titulo">
      <Container>
        <SheetHeader id="empezar-titulo" eyebrow="Para empezar" title="Tres pasos" muted="y listo." center>
          No hay nada que instalar. Empezás con lo básico y la clínica se acomoda sola.
        </SheetHeader>

        <ol className="mt-10 grid grid-cols-1 gap-3 sm:mt-14 md:grid-cols-3">
          {STEPS.map(({ title, text, Icon }, i) => (
            <FadeIn as="li" key={title} delay={i * 0.08} className="glass flex flex-col rounded-[28px] p-6 sm:p-7">
              <div className="flex items-center justify-between">
                <span className="display-num text-[44px] leading-none text-ink-3" aria-hidden>
                  {String(i + 1).padStart(2, "0")}
                </span>
                <span className="grid size-11 place-items-center rounded-full bg-night text-night-fg" aria-hidden>
                  <Icon className="size-5" strokeWidth={1.75} />
                </span>
              </div>
              <h3 className="mt-6 text-[22px] font-medium leading-tight tracking-[-0.03em] text-ink">
                <span className="sr-only">Paso {i + 1}: </span>
                {title}
              </h3>
              <p className="mt-2 text-[15px] leading-relaxed text-ink-2">{text}</p>
            </FadeIn>
          ))}
        </ol>

        <p className="mt-8 text-center text-[15px] text-ink-2">
          ¿Tenés tus pacientes en Excel? En el plan Centro los cargamos por vos.{" "}
          <a href="#planes" className="inline-flex items-center gap-1 font-medium text-ink underline decoration-line-strong underline-offset-4 hover:decoration-ink">
            Ver planes <ArrowRight className="size-4" strokeWidth={1.75} aria-hidden />
          </a>
        </p>
      </Container>
    </Sheet>
  );
}

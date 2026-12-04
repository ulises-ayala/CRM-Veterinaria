import { Plus } from "lucide-react";
import { FadeIn } from "./bits/fade-in";
import { Container, Sheet } from "./sheet";

const FAQ = [
  { q: "¿Hay que instalar algo?", a: "No. Huella funciona en el navegador, en la compu del mostrador, en una tablet o en el celular. Entrás, cargás y listo." },
  { q: "¿Los dueños necesitan contraseña?", a: "No. Reciben un enlace mágico por email: dura 30 minutos y se usa una sola vez. Si lo necesitan de nuevo, piden otro." },
  { q: "¿Funciona en el celular?", a: "Sí. El portal de los dueños está pensado para el celular, y el panel de la clínica se adapta a tablet y teléfono." },
  { q: "¿Los datos de mi clínica están separados de otras?", a: "Sí. Cada clínica ve solamente lo suyo: sus pacientes, sus dueños, su agenda y su plan sanitario." },
  { q: "¿Puedo poner mi color y mi logo?", a: "Sí. Tu nombre, tu logo y tu color aparecen en el portal y en el panel. Podés cambiarlos cuando quieras desde Configuración." },
  { q: "¿Cómo empiezo?", a: "Probando la demo: tiene una clínica de ejemplo con dueños, mascotas, vacunas y turnos cargados para que la recorras sin compromiso." },
];

export function Faq() {
  return (
    <Sheet tone="sunken" id="preguntas" labelledBy="preguntas-titulo" className="pb-28 sm:pb-40">
      <Container>
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-[1fr_1.2fr] lg:gap-20">
          <FadeIn>
            <h2 id="preguntas-titulo" className="text-[40px] leading-[0.98] tracking-[-0.045em] sm:text-[64px]">Preguntas, respondidas en criollo.</h2>
            <p className="mt-5 max-w-sm text-[15px] leading-relaxed text-ink-2 sm:text-[17px]">Lo que suelen preguntar las veterinarias antes de probar.</p>
          </FadeIn>
          <FadeIn delay={0.1}>
            <div className="border-b border-line-strong/50">
              {FAQ.map((f) => (
                <details key={f.q} className="faq-item group border-t border-line-strong/50">
                  <summary className="flex cursor-pointer items-center justify-between gap-6 rounded-md py-5 text-[18px] font-semibold tracking-[-0.01em] sm:text-[20px]">
                    {f.q}
                    <span className="grid size-9 shrink-0 place-items-center rounded-full bg-sunken transition-transform duration-300 ease-[var(--ease-out)] group-open:rotate-45 group-open:bg-brand group-open:text-brand-fg">
                      <Plus className="size-4" aria-hidden />
                    </span>
                  </summary>
                  <p className="max-w-xl pb-6 pr-12 text-[15px] leading-relaxed text-ink-2 sm:text-[16px]">{f.a}</p>
                </details>
              ))}
            </div>
          </FadeIn>
        </div>
      </Container>
    </Sheet>
  );
}

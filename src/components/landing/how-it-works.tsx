import { Container, Sheet, SheetHeader } from "./sheet";
import { Reveal } from "./reveal";
import { TidyReminder } from "./mocks";

const MESSY = [
  { text: "Thor – antirrábica ???", struck: false, rot: "-rotate-1" },
  { text: "llamar a la de Mora (vacuna gatos)", struck: true, rot: "rotate-[0.8deg]" },
  { text: "Toby: ¿la de marzo o la de abril?", struck: false, rot: "-rotate-[0.6deg]" },
  { text: "Kiwi – revisar pico", struck: true, rot: "rotate-1" },
  { text: "pregunta Luna x desparasitación!!", struck: false, rot: "-rotate-[1.2deg]" },
  { text: "¿Quién avisó a Coco?", struck: false, rot: "rotate-[0.5deg]" },
];

export function HowItWorks() {
  return (
    <Sheet tone="paper" id="como-funciona" labelledBy="como-titulo">
      <Container>
        <Reveal>
          <SheetHeader id="como-titulo" title="Lo que antes era una libreta, ahora se cuida solo.">
            Las fechas de las vacunas vivían en cuadernos, notas sueltas y la memoria de quien atendía. Huella las anota por vos y te dice a quién avisar.
          </SheetHeader>
        </Reveal>

        <div className="mt-14 grid grid-cols-1 gap-4 sm:mt-20 lg:grid-cols-2 lg:gap-6">
          <Reveal className="night-scope relative overflow-hidden rounded-[28px] bg-night p-6 text-night-fg sm:p-10">
            <p className="text-[12px] font-semibold uppercase tracking-[0.08em] text-night-fg-2">La libreta de siempre</p>
            <ul className="mt-6 space-y-3.5">
              {MESSY.map((m) => (
                <li
                  key={m.text}
                  className={`${m.rot} w-fit max-w-full border-b border-dashed border-white/20 pb-1.5 font-display text-[22px] font-medium leading-tight tracking-[-0.02em] sm:text-[26px] ${
                    m.struck ? "text-night-fg-2/70 line-through decoration-apricot decoration-[3px]" : "text-night-fg"
                  }`}
                >
                  {m.text}
                </li>
              ))}
            </ul>
            <p className="mt-8 max-w-sm text-[14px] leading-relaxed text-night-fg-2">Se pierden hojas, se repiten llamados y siempre hay alguien que se olvida de avisar.</p>
          </Reveal>

          <Reveal delay={120} className="relative overflow-hidden rounded-[28px] bg-apricot p-6 text-ink sm:p-10">
            <p className="text-[12px] font-semibold uppercase tracking-[0.08em] text-apricot-ink">Con Huella</p>
            <div className="mt-6 space-y-2.5">
              <Reveal delay={200}><TidyReminder pet="Thor" species="DOG" what="Antirrábica" when="Vencida hace 12 días" tone="danger" /></Reveal>
              <Reveal delay={380}><TidyReminder pet="Mora" species="CAT" what="Triple felina" when="Vencida hace 2 días" tone="danger" /></Reveal>
              <Reveal delay={560}><TidyReminder pet="Toby" species="DOG" what="Antirrábica" when="En 4 días" tone="warn" /></Reveal>
              <Reveal delay={740}><TidyReminder pet="Luna" species="DOG" what="Desparasitación" when="Avisada · espera respuesta" tone="ok" /></Reveal>
            </div>
            <p className="mt-8 max-w-sm text-[14px] font-medium leading-relaxed text-apricot-ink">Cada mascota con su fecha, ordenadas por urgencia y con el mensaje listo para enviar.</p>
          </Reveal>
        </div>
      </Container>
    </Sheet>
  );
}

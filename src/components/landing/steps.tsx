import { ArrowUpRight, BellRing, ClipboardList, FileSpreadsheet, PawPrint, type LucideIcon } from "lucide-react";
import { buttonClass } from "@/components/ui/button";
import { contactWhatsAppUrl } from "@/lib/contact";
import { FadeIn } from "./bits/fade-in";
import { Container, Sheet, SheetHeader } from "./sheet";

const STEPS: { title: string; text: string; Icon: LucideIcon }[] = [
  { title: "Cargá tu clínica", text: "Datos, horarios, plan sanitario y precios. Queda lista en unos minutos.", Icon: ClipboardList },
  { title: "Sumá a tus pacientes", text: "Dueño, mascota y lo que ya tiene aplicado. Huella calcula las próximas fechas por vos.", Icon: PawPrint },
  { title: "Avisá con un toque", text: "Cuando se acerca una fecha, el mensaje sale escrito. Vos solo apretás enviar.", Icon: BellRing },
];

const MIGRATION = [
  { title: "Mandanos lo que tengas", text: "Tus planillas de Excel o la exportación de tu sistema anterior." },
  { title: "Lo pasamos a Huella", text: "Revisamos los datos y los cargamos con vos, sin perder el historial." },
  { title: "Seguís atendiendo", text: "No hace falta cortar: mientras tanto la clínica funciona como siempre." },
];

/** Para empezar: tres tarjetas cortas, numeradas, con un ícono cada una, y el bloque de migración. */
export function Steps() {
  const migrate = contactWhatsAppUrl("¡Hola! Uso Excel u otro sistema en mi veterinaria y quiero pasar mis datos a Huella.");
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

        {/* Migración: para la clínica que ya lleva sus datos en Excel o en otro sistema */}
        <FadeIn delay={0.1} className="glass-accent mt-3 grid grid-cols-1 gap-6 rounded-[28px] p-6 sm:p-8 lg:grid-cols-[1fr_1.1fr] lg:items-center lg:gap-10 lg:p-10">
          <div>
            <span className="grid size-11 place-items-center rounded-full bg-night text-night-fg" aria-hidden>
              <FileSpreadsheet className="size-5" strokeWidth={1.75} />
            </span>
            <h3 className="mt-5 text-[26px] font-medium leading-[1.1] tracking-[-0.035em] text-ink sm:text-[32px]">
              ¿Venís de Excel o de otro sistema?
              <span className="text-ink-2"> Te ayudamos a pasar tus datos.</span>
            </h3>
            <p className="mt-3 max-w-md text-[15px] leading-relaxed text-ink-2">
              Dueños, mascotas y vacunas aplicadas: no empezás de cero ni perdés el historial. Está incluido en todos los planes, sin costo extra.
            </p>
            {migrate && (
              <a
                href={migrate}
                target="_blank"
                rel="noopener noreferrer"
                className={buttonClass("primary", "lg", "mt-6 h-12 gap-2.5 pl-6 pr-1.5")}
              >
                Consultanos por la migración
                <span className="grid size-9 place-items-center rounded-full bg-night-fg text-night" aria-hidden>
                  <ArrowUpRight className="size-4" strokeWidth={1.75} />
                </span>
              </a>
            )}
          </div>
          <ol className="space-y-2">
            {MIGRATION.map((m, i) => (
              <li key={m.title} className="flex gap-3 rounded-[20px] bg-white/70 p-4">
                <span className="grid size-8 shrink-0 place-items-center rounded-full bg-night font-display text-[14px] font-semibold text-night-fg" aria-hidden>
                  {i + 1}
                </span>
                <div>
                  <p className="text-[16px] font-semibold leading-snug tracking-[-0.01em] text-ink">{m.title}</p>
                  <p className="mt-0.5 text-[14px] leading-snug text-ink-2">{m.text}</p>
                </div>
              </li>
            ))}
          </ol>
        </FadeIn>
      </Container>
    </Sheet>
  );
}

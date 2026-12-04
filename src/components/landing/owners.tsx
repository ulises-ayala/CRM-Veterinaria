import Image from "next/image";
import { Bell, CalendarPlus, MessageCircle, Smartphone } from "lucide-react";
import { FadeIn } from "./bits/fade-in";
import { Container, Sheet, SheetHeader } from "./sheet";

const BENEFITS = [
  { Icon: CalendarPlus, title: "Ven la próxima vacuna", text: "Cada mascota con su historial y la fecha de lo que viene, sin tener que llamar." },
  { Icon: Bell, title: "Reciben el aviso a tiempo", text: "Les llega por WhatsApp o email unos días antes del vencimiento." },
  { Icon: MessageCircle, title: "Piden turno por WhatsApp", text: "Un botón los lleva directo a escribirle a tu clínica." },
  { Icon: Smartphone, title: "Sin instalar nada", text: "Entran con un enlace al email, sin contraseña. Funciona en cualquier celular." },
];

/** Marco de celular en CSS con la captura real del portal. */
function Phone() {
  return (
    <div className="relative mx-auto w-[260px] rounded-[40px] border-[7px] border-night bg-night sm:w-[280px]">
      <div className="relative aspect-[390/844] overflow-hidden rounded-[32px] bg-paper">
        <Image
          src="/images/product/portal-movil.webp"
          alt="Portal del dueño en el celular: Carolina ve a sus mascotas y lo que les toca"
          fill
          sizes="280px"
          className="object-cover object-top"
        />
      </div>
    </div>
  );
}

export function Owners() {
  return (
    <Sheet tone="sunken" id="para-los-duenos" labelledBy="duenos-titulo">
      <Container>
        <div className="grid grid-cols-1 items-center gap-14 lg:grid-cols-[auto_1fr] lg:gap-24">
          <FadeIn className="order-2 lg:order-1">
            <Phone />
          </FadeIn>
          <div className="order-1 lg:order-2">
            <SheetHeader id="duenos-titulo" eyebrow="Para los dueños" title="Los dueños ven todo desde el celular.">
              Es el portal de tu clínica: con tu nombre, tu logo y tu color.
            </SheetHeader>
            <ul className="mt-10 grid grid-cols-1 gap-x-10 gap-y-7 sm:grid-cols-2">
              {BENEFITS.map(({ Icon, title, text }, i) => (
                <FadeIn as="li" key={title} delay={i * 0.08} className="flex gap-4">
                  <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-brand-100 text-brand-800"><Icon className="size-5" aria-hidden /></span>
                  <div>
                    <h3 className="text-[17px] tracking-[-0.02em]">{title}</h3>
                    <p className="mt-1 text-[14.5px] leading-relaxed text-ink-2">{text}</p>
                  </div>
                </FadeIn>
              ))}
            </ul>
          </div>
        </div>
      </Container>
    </Sheet>
  );
}

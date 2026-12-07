import Image from "next/image";
import Link from "next/link";
import { Check } from "lucide-react";
import { buttonClass } from "@/components/ui/button";
import { SCENES } from "@/lib/assets";
import { HeroRotator } from "./hero-rotator";
import { LiveFeed } from "./live-feed";
import { Container } from "./sheet";

const TRUST = ["Sin instalar nada", "Avisos por WhatsApp y email", "Agenda, internación, ventas y caja", "Portal para los dueños"];

export function Hero() {
  return (
    <section aria-labelledby="hero-title" className="relative pb-16 pt-28 sm:pb-24 sm:pt-36">
      <Container>
        <h1 id="hero-title" className="rise max-w-[64rem] text-[46px] leading-[0.98] tracking-[-0.05em] text-ink sm:text-[72px] lg:text-[84px]">
          Que no se te pase ninguna <HeroRotator />
        </h1>
        <div className="rise mt-8 flex flex-col items-start gap-7" style={{ "--i": 2 } as React.CSSProperties}>
          <p className="max-w-[34rem] text-[16px] leading-relaxed text-ink-2 sm:text-[18px]">
            Huella lleva la ficha de cada mascota, calcula cuándo le toca la próxima dosis y avisa al dueño. Y ordena el resto de la clínica: agenda, internación, mostrador, caja y números. Vos atendés; ella se acuerda.
          </p>
          <div className="flex shrink-0 flex-wrap items-center gap-x-6 gap-y-4">
            <Link href="/login" className={buttonClass("primary", "lg", "rounded-full px-7")}>Probá la demo</Link>
            <a href="#como-funciona" className="rounded-full text-[15px] font-medium text-ink underline decoration-ink/30 underline-offset-[6px] transition-colors hover:decoration-ink">
              Ver cómo funciona
            </a>
          </div>
        </div>

        <div className="rise relative mt-12 sm:mt-16" style={{ "--i": 4 } as React.CSSProperties}>
          <div className="relative aspect-[4/3] overflow-hidden rounded-[24px] bg-sunken sm:aspect-[16/8] sm:rounded-[32px]">
            <Image
              src={SCENES.heroClinica}
              alt="Un border collie descansando en el piso de una clínica mientras alguien lo acaricia"
              fill
              priority
              sizes="(min-width:1280px) 1160px, 92vw"
              className="object-cover object-[50%_40%]"
            />
          </div>
          {/* Actividad de la clínica en vivo. Mobile: debajo de la foto, montada sobre su borde; desktop: flotando sobre la foto */}
          <div className="relative z-10 -mt-12 px-3 sm:absolute sm:bottom-8 sm:right-8 sm:mt-0 sm:w-[25rem] sm:px-0">
            <p className="sr-only">Ejemplos de lo que pasa en la clínica: avisos enviados, turnos, internados, ventas y caja.</p>
            <LiveFeed />
          </div>
        </div>

        <ul className="mt-14 flex flex-wrap gap-x-7 gap-y-2 text-[14px] text-ink-2 sm:mt-16">
          {TRUST.map((t) => (
            <li key={t} className="flex items-center gap-1.5">
              <Check className="size-4 text-brand-700" strokeWidth={2.6} aria-hidden /> {t}
            </li>
          ))}
        </ul>
      </Container>
    </section>
  );
}

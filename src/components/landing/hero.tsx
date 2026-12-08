import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight, Check } from "lucide-react";
import { buttonClass } from "@/components/ui/button";
import { SCENES } from "@/lib/assets";
import { HeroRotator } from "./hero-rotator";
import { LiveFeed } from "./live-feed";
import { Container, Eyebrow, ShotFrame } from "./sheet";

const TRUST = ["Sin instalar nada", "Avisos por WhatsApp y email", "Agenda, internación, ventas y caja", "Portal para los dueños"];

export function Hero() {
  return (
    <section aria-labelledby="hero-title" className="relative pb-14 pt-28 sm:pb-20 sm:pt-40">
      <Container>
        <Eyebrow className="rise"><span>Gestión para veterinarias<span className="hidden sm:inline">, con portal para los dueños</span></span></Eyebrow>
        <h1
          id="hero-title"
          className="rise mt-7 text-[44px] leading-[0.98] tracking-[-0.05em] text-ink sm:text-[76px] lg:text-[96px]"
          style={{ "--i": 1 } as React.CSSProperties}
        >
          Que no se te pase ninguna
          <span className="block text-ink-2">
            <HeroRotator />
          </span>
        </h1>

        <div
          className="rise mt-8 flex flex-col gap-7 sm:mt-10 lg:flex-row lg:items-end lg:justify-between lg:gap-12"
          style={{ "--i": 2 } as React.CSSProperties}
        >
          <p className="max-w-[35rem] text-[17px] leading-relaxed text-ink-2 sm:text-[19px]">
            Huella lleva la ficha de cada mascota, calcula cuándo le toca la próxima dosis y le avisa al dueño. Y ordena el resto de la clínica: agenda, internación, mostrador, caja y números.{" "}
            <span className="text-ink">Vos atendés; Huella se acuerda.</span>
          </p>
          <div className="flex shrink-0 flex-col gap-2.5 sm:flex-row sm:items-center sm:gap-3">
            <Link href="/login" className={buttonClass("primary", "lg", "h-14 gap-3 pl-7 pr-2 text-[16px]")}>
              <span className="flex-1 text-left">Probá la demo</span>
              <span className="grid size-10 place-items-center rounded-full bg-night-fg text-night" aria-hidden>
                <ArrowUpRight className="size-[18px]" strokeWidth={1.75} />
              </span>
            </Link>
            <a href="#como-funciona" className={buttonClass("secondary", "lg", "h-14 px-7 text-[16px]")}>
              Ver cómo funciona
            </a>
          </div>
        </div>

        {/* El producto y un paciente: captura real del panel en un marco de vidrio + foto con la actividad en vivo encima.
            En el celular no se muestra: apilado era una pared de imágenes que no sumaba. Sin `priority`: las imágenes son lazy,
            así el celular (donde están ocultas) no las descarga y en desktop, al estar cerca del pliegue, cargan igual enseguida. */}
        <div className="rise mt-16 hidden grid-cols-1 gap-3 sm:grid lg:grid-cols-12" style={{ "--i": 4 } as React.CSSProperties}>
          <div className="glass relative order-1 overflow-hidden rounded-[28px] p-1.5 sm:rounded-[32px] sm:p-2 lg:order-2 lg:col-span-4">
            <div className="relative h-[420px] overflow-hidden rounded-[22px] bg-sunken sm:h-[480px] lg:h-full lg:min-h-[480px] lg:rounded-[24px]">
              <Image
                src={SCENES.heroClinica}
                alt="Un border collie descansando en el piso de una clínica mientras alguien lo acaricia"
                fill
                sizes="(min-width:1024px) 400px, 92vw"
                className="object-cover object-[58%_40%]"
              />
              <span aria-hidden className="absolute inset-x-0 bottom-0 h-3/5 bg-gradient-to-t from-night/45 to-transparent" />
              {/* Actividad de la clínica en vivo, apoyada sobre la foto */}
              <div className="absolute inset-x-2.5 bottom-2.5 sm:inset-x-3 sm:bottom-3">
                <p className="sr-only">Ejemplos de lo que pasa en la clínica: avisos enviados, turnos, internados, ventas y caja.</p>
                <LiveFeed />
              </div>
            </div>
          </div>
          <ShotFrame
            className="order-2 lg:order-1 lg:col-span-8"
            shots={[{ src: "/images/screens/panel-inicio.webp", alt: "Pantalla de inicio del panel de Huella: el próximo turno, la agenda de hoy y a quién hay que avisar" }]}
            path="huella.app/panel"
            sizes="(min-width:1280px) 780px, (min-width:1024px) 62vw, 92vw"
          />
        </div>

        <ul className="mt-6 flex flex-wrap gap-2 sm:mt-8">
          {TRUST.map((t) => (
            <li key={t} className="pill-white inline-flex h-9 items-center gap-2 rounded-full pl-1.5 pr-3.5 text-[13.5px] font-medium text-ink-2">
              <span className="grid size-6 place-items-center rounded-full bg-night text-night-fg" aria-hidden>
                <Check className="size-3.5" strokeWidth={2.25} />
              </span>
              {t}
            </li>
          ))}
        </ul>
      </Container>
    </section>
  );
}

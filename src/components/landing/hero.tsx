import Link from "next/link";
import { ArrowUpRight, Check } from "lucide-react";
import { buttonClass } from "@/components/ui/button";
import { contactWhatsAppUrl } from "@/lib/contact";
import { HeroRotator } from "./hero-rotator";
import { Container, Eyebrow, ShotFrame } from "./sheet";

const TRUST = ["14 días gratis, sin tarjeta", "Sin instalar nada", "En la compu, la tablet o el celular", "Avisos por WhatsApp y email"];

export function Hero() {
  const trial = contactWhatsAppUrl("¡Hola! Quiero probar Huella 14 días gratis en mi veterinaria.");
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
            <a
              href={trial ?? "/login"}
              {...(trial ? { target: "_blank", rel: "noopener noreferrer" } : {})}
              className={buttonClass("primary", "lg", "h-14 gap-3 pl-7 pr-2 text-[16px]")}
            >
              <span className="flex-1 text-left">Probá gratis 14 días</span>
              <span className="grid size-10 place-items-center rounded-full bg-night-fg text-night" aria-hidden>
                <ArrowUpRight className="size-[18px]" strokeWidth={1.75} />
              </span>
            </a>
            <Link href="/login" className={buttonClass("secondary", "lg", "h-14 px-7 text-[16px]")}>
              Ver la demo
            </Link>
          </div>
        </div>

        <ul className="rise mt-8 flex flex-wrap gap-2" style={{ "--i": 3 } as React.CSSProperties}>
          {TRUST.map((t) => (
            <li key={t} className="pill-white inline-flex h-9 items-center gap-2 rounded-full pl-1.5 pr-3.5 text-[13.5px] font-medium text-ink-2">
              <span className="grid size-6 place-items-center rounded-full bg-night text-night-fg" aria-hidden>
                <Check className="size-3.5" strokeWidth={2.25} />
              </span>
              {t}
            </li>
          ))}
        </ul>

        {/* El producto: captura real del panel en un marco de vidrio. En el celular no se muestra (no se lee en una pantalla chica).
            Sin `priority`: es lazy, así el celular no la descarga y en desktop, cerca del pliegue, carga igual enseguida. */}
        <div className="rise mt-16 hidden sm:block" style={{ "--i": 4 } as React.CSSProperties}>
          <ShotFrame
            shots={[{ src: "/images/screens/panel-inicio.webp", alt: "Pantalla de inicio del panel de Huella: el próximo turno, la agenda de hoy y a quién hay que avisar" }]}
            path="huella.app/panel"
            sizes="(min-width:1280px) 1160px, 92vw"
          />
        </div>
      </Container>
    </section>
  );
}

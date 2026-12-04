import Image from "next/image";
import Link from "next/link";
import { Check } from "lucide-react";
import { buttonClass } from "@/components/ui/button";
import { SCENES } from "@/lib/assets";
import { WaBubble } from "./mocks";
import { Container } from "./sheet";

const TRUST = ["Sin instalar nada", "Avisos por WhatsApp", "Portal para los dueños"];

export function Hero() {
  return (
    <section aria-labelledby="hero-title" className="night-scope relative isolate flex min-h-[max(560px,100svh)] sm:min-h-[max(720px,100svh)] flex-col overflow-hidden bg-night text-night-fg">
      <div className="absolute right-0 top-0 -z-20 h-[430px] w-full lg:inset-y-0 lg:h-auto lg:w-[62%] lg:[mask-image:linear-gradient(to_right,transparent,black_30%)]">
        <Image
          src={SCENES.heroClinica}
          alt="Un border collie descansando en el piso de una clínica mientras alguien lo acaricia"
          fill
          priority
          sizes="(min-width:1024px) 62vw, 100vw"
          className="object-cover object-[45%_8%] lg:object-[28%_22%]"
        />
      </div>
      {/* Degradado noche desde la izquierda (y desde abajo en mobile) para que el titular se lea */}
      <span aria-hidden className="hero-fade absolute inset-0 -z-10" />

      <Container className="relative flex flex-1 flex-col justify-start pb-32 pt-[400px] sm:justify-center sm:pb-48 sm:pt-32">
        <div className="max-w-[46rem]">
          <h1 id="hero-title" className="rise text-[56px] leading-[0.92] tracking-[-0.05em] text-night-fg sm:text-[88px] lg:text-[96px]">
            Que ninguna mascota se quede sin su próxima vacuna.
          </h1>
          <p className="rise mt-6 max-w-[30rem] text-[16px] leading-relaxed text-night-fg/90 sm:text-[18px]" style={{ "--i": 3 } as React.CSSProperties}>
            Huella ordena las fichas, avisa a los dueños por WhatsApp cuando se acerca una vacuna y les da un portal en el celular para que vean todo ellos mismos.
          </p>
          <ul className="rise mt-6 flex flex-wrap gap-x-5 gap-y-2 text-[14px] text-night-fg" style={{ "--i": 4 } as React.CSSProperties}>
            {TRUST.map((t) => (
              <li key={t} className="flex items-center gap-1.5">
                <Check className="size-4 text-brand" strokeWidth={2.6} aria-hidden /> {t}
              </li>
            ))}
          </ul>
          <div className="rise mt-8 flex flex-wrap items-center gap-x-6 gap-y-4" style={{ "--i": 5 } as React.CSSProperties}>
            <Link href="/login" className={buttonClass("primary", "lg", "rounded-full px-7")}>Probar la demo</Link>
            <a href="#como-funciona" className="text-[15px] font-medium text-night-fg underline decoration-white/40 underline-offset-[6px] transition-colors hover:decoration-night-fg">
              Ver cómo funciona
            </a>
          </div>
        </div>
      </Container>

      {/* Burbujas flotantes sobre la foto (decorativas: el mensaje ya está contado en el texto) */}
      <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 bottom-0">
        <div className="absolute right-4 top-[236px] flex flex-col items-end gap-2.5 sm:right-[7%] sm:top-auto sm:bottom-[26%] lg:bottom-[30%]">
          <span className="bubble-in hidden items-center gap-2 sm:inline-flex rounded-full bg-night/85 px-3 py-1.5 text-[12px] font-medium text-night-fg" style={{ "--d": "1500ms" } as React.CSSProperties}>
            <span className="size-1.5 rounded-full bg-[#4ade80]" /> Recordatorio enviado · hace 2 min
          </span>
          <WaBubble from="clinic" className="bubble-in max-w-[13.5rem] sm:max-w-[19rem] [--d:700ms]">
            Hola Carolina 👋 A Luna le toca la antirrábica el 12/03. ¿Te reservamos turno?
          </WaBubble>
          <WaBubble from="reply" className="bubble-in [--d:1150ms]">
            ¡Sí! El sábado a la mañana 🐾
          </WaBubble>
        </div>
      </div>
    </section>
  );
}

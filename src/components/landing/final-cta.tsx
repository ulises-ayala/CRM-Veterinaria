import Link from "next/link";
import { ArrowUpRight, LayoutDashboard, Smartphone } from "lucide-react";
import { buttonClass } from "@/components/ui/button";
import { FadeIn } from "./bits/fade-in";
import { CopyButton } from "@/components/ui/copy-button";
import { Container } from "./sheet";

function Credential({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-3 border-t border-line py-2.5">
      <div className="min-w-0">
        <p className="text-[12px] text-ink-2">{label}</p>
        <p className="truncate font-mono text-[14px] text-ink">{value}</p>
      </div>
      <CopyButton value={value} what={label} variant="ghost" />
    </div>
  );
}

/** Cierre: la tarjeta de acento (degradé de marca con grano) con las dos puertas de la demo. */
export function FinalCta({ demo }: { demo: boolean }) {
  return (
    <section id="probar" aria-labelledby="cta-titulo" className="scroll-mt-20 px-2 py-4 sm:px-4 sm:py-8">
      <div className="glass-accent mx-auto max-w-[1408px] rounded-[28px] py-16 sm:rounded-[44px] sm:py-24">
        <Container>
          <FadeIn className="mx-auto max-w-[44rem] text-center">
            <h2 id="cta-titulo" className="text-[40px] leading-[1] tracking-[-0.045em] text-ink sm:text-[60px] lg:text-[72px]">
              Probala con una clínica <span className="text-ink-2">de ejemplo.</span>
            </h2>
            <p className="mx-auto mt-5 max-w-[36rem] text-[16px] leading-relaxed text-ink-2 sm:text-[18px]">
              Cargamos dueños, mascotas, turnos, internados, ventas y caja para que recorras Huella como si fuera tu veterinaria. Elegí desde qué lado querés mirar.
            </p>
          </FadeIn>

          <div className="mx-auto mt-12 grid max-w-[54rem] grid-cols-1 gap-3 sm:mt-14 md:grid-cols-2">
            <FadeIn className="glass flex flex-col rounded-[28px] bg-white/80 p-6 text-ink sm:p-7">
              <span className="grid size-12 place-items-center rounded-full bg-night text-night-fg" aria-hidden>
                <LayoutDashboard className="size-5" strokeWidth={1.75} />
              </span>
              <p className="mt-5 text-[13px] font-medium text-ink-2">Para la clínica</p>
              <h3 className="mt-1 text-[26px] font-medium tracking-[-0.03em]">Panel de la veterinaria</h3>
              <p className="mt-1.5 text-[15px] leading-relaxed text-ink-2">Fichas, agenda, internación, ventas y caja, como lo usaría tu recepción.</p>
              {demo && (
                <div className="mt-5">
                  <Credential label="Email" value="admin@sanroque.vet" />
                  <Credential label="Contraseña" value="demo1234" />
                </div>
              )}
              <div className="mt-auto pt-6">
                <Link href="/login" className={buttonClass("primary", "lg", "h-14 w-full pl-6 pr-2 text-[16px]")}>
                  <span className="flex-1 text-left">Entrar al panel</span>
                  <span className="grid size-10 place-items-center rounded-full bg-night-fg text-night" aria-hidden>
                    <ArrowUpRight className="size-[18px]" strokeWidth={1.75} />
                  </span>
                </Link>
              </div>
            </FadeIn>
            <FadeIn delay={0.1} className="glass flex flex-col rounded-[28px] bg-white/80 p-6 text-ink sm:p-7">
              <span className="pill-white grid size-12 place-items-center rounded-full text-ink" aria-hidden>
                <Smartphone className="size-5" strokeWidth={1.75} />
              </span>
              <p className="mt-5 text-[13px] font-medium text-ink-2">Para los dueños</p>
              <h3 className="mt-1 text-[26px] font-medium tracking-[-0.03em]">Portal del dueño</h3>
              <p className="mt-1.5 text-[15px] leading-relaxed text-ink-2">Lo que ve Carolina en su celular. El enlace de acceso aparece en pantalla, sin correo.</p>
              {demo && (
                <div className="mt-5">
                  <Credential label="Email del dueño" value="dueno@demo.vet" />
                </div>
              )}
              <div className="mt-auto pt-6">
                <Link href="/c/san-roque/portal" className={buttonClass("secondary", "lg", "h-14 w-full pl-6 pr-2 text-[16px]")}>
                  <span className="flex-1 text-left">Abrir el portal</span>
                  <span className="grid size-10 place-items-center rounded-full bg-night text-night-fg" aria-hidden>
                    <ArrowUpRight className="size-[18px]" strokeWidth={1.75} />
                  </span>
                </Link>
              </div>
            </FadeIn>
          </div>
        </Container>
      </div>
    </section>
  );
}

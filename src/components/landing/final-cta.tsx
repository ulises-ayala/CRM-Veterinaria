import Link from "next/link";
import { buttonClass } from "@/components/ui/button";
import { FadeIn } from "./bits/fade-in";
import { BlurTitle } from "./bits/title";
import { CopyButton } from "./copy-button";
import { Container, Sheet } from "./sheet";

function Credential({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-3 border-t border-line py-2.5">
      <div className="min-w-0">
        <p className="text-[12px] text-ink-3">{label}</p>
        <p className="truncate font-mono text-[14px] text-ink">{value}</p>
      </div>
      <CopyButton value={value} label={label} />
    </div>
  );
}

export function FinalCta({ demo }: { demo: boolean }) {
  return (
    <Sheet tone="night" id="probar" labelledBy="cta-titulo">
      <Container>
        <div className="mx-auto max-w-[40rem] text-center">
          <h2 id="cta-titulo" className="text-[40px] leading-[1] tracking-[-0.045em] text-night-fg sm:text-[60px]">
            <BlurTitle text="Probala con una clínica de ejemplo." />
          </h2>
          <p className="mt-5 text-[16px] leading-relaxed text-night-fg-2 sm:text-[17px]">
            Cargamos dueños, mascotas, turnos, internados, ventas y caja para que recorras Huella como si fuera tu veterinaria: agenda, internación, ventas, caja y estadísticas. Elegí desde qué lado querés mirar.
          </p>
        </div>

        <div className="mx-auto mt-12 grid max-w-[52rem] grid-cols-1 gap-4 sm:mt-16 md:grid-cols-2 md:gap-5">
          <FadeIn className="soft-card flex flex-col rounded-card p-6 text-ink">
            <p className="text-[12px] font-semibold uppercase tracking-[0.08em] text-brand-800">Para la clínica</p>
            <h3 className="mt-2 text-[24px] tracking-[-0.03em]">Panel de la veterinaria</h3>
            <p className="mt-1.5 text-[14.5px] leading-relaxed text-ink-2">Fichas, agenda, internación, ventas y caja, como lo usaría tu recepción.</p>
            {demo && (
              <div className="mt-5">
                <Credential label="Email" value="admin@sanroque.vet" />
                <Credential label="Contraseña" value="demo1234" />
              </div>
            )}
            <div className="mt-auto pt-6">
              <Link href="/login" className={buttonClass("primary", "lg", "w-full rounded-full")}>Entrar al panel</Link>
            </div>
          </FadeIn>
          <FadeIn delay={0.1} className="soft-card flex flex-col rounded-card p-6 text-ink">
            <p className="text-[12px] font-semibold uppercase tracking-[0.08em] text-brand-800">Para los dueños</p>
            <h3 className="mt-2 text-[24px] tracking-[-0.03em]">Portal del dueño</h3>
            <p className="mt-1.5 text-[14.5px] leading-relaxed text-ink-2">Lo que ve Carolina en su celular. El enlace de acceso aparece en pantalla, sin correo.</p>
            {demo && (
              <div className="mt-5">
                <Credential label="Email del dueño" value="dueno@demo.vet" />
              </div>
            )}
            <div className="mt-auto pt-6">
              <Link href="/c/san-roque/portal" className={buttonClass("night", "lg", "w-full rounded-full")}>Abrir el portal</Link>
            </div>
          </FadeIn>
        </div>
      </Container>
    </Sheet>
  );
}

import Image from "next/image";
import Link from "next/link";
import { buttonClass } from "@/components/ui/button";
import { SCENES } from "@/lib/assets";
import { Reveal } from "./reveal";
import { Container, Sheet } from "./sheet";

export function FinalCta({ demo }: { demo: boolean }) {
  return (
    <Sheet tone="night" id="probar" labelledBy="cta-titulo">
      <Container>
        <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-[1.1fr_1fr] lg:gap-16">
          <Reveal>
            <h2 id="cta-titulo" className="text-[44px] leading-[0.95] tracking-[-0.05em] text-night-fg sm:text-[72px]">Tu próxima vacuna puede salir sola.</h2>
            <p className="mt-5 max-w-md text-[16px] leading-relaxed text-night-fg-2">Hay dueños, mascotas, vacunas y turnos cargados para que recorras Huella como si fuera tu veterinaria.</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/login" className={buttonClass("primary", "lg", "rounded-full px-7")}>Probar la demo</Link>
              <Link href="/c/san-roque/portal" className={buttonClass("ghost", "lg", "rounded-full border border-white/20 px-7 text-night-fg hover:bg-white/10 hover:text-night-fg")}>
                Portal de dueños (demo)
              </Link>
            </div>
            {demo && (
              <dl className="mt-10 max-w-lg space-y-5 border-t border-white/15 pt-6 text-sm">
                <div>
                  <dt className="font-semibold text-apricot">Panel de la veterinaria</dt>
                  <dd className="mt-1"><code className="font-mono text-[13px]">admin@sanroque.vet</code> · <code className="font-mono text-[13px]">demo1234</code></dd>
                  <dd className="mt-0.5 text-night-fg-2">También vet@sanroque.vet y recepcion@sanroque.vet</dd>
                </div>
                <div>
                  <dt className="font-semibold text-apricot">Portal del dueño</dt>
                  <dd className="mt-1"><code className="font-mono text-[13px]">dueno@demo.vet</code> en <Link className="underline underline-offset-4" href="/c/san-roque/portal">/c/san-roque/portal</Link></dd>
                  <dd className="mt-0.5 text-night-fg-2">El enlace de acceso aparece en pantalla, sin correo.</dd>
                </div>
              </dl>
            )}
          </Reveal>
          <Reveal delay={120} className="relative aspect-[4/3] overflow-hidden rounded-[28px] sm:rounded-[40px]">
            <Image src={SCENES.hogarAbrazo} alt="Una mujer abraza a su golden retriever en el sillón" fill sizes="(min-width:1024px) 560px, 92vw" className="object-cover" style={{ objectPosition: "50% 40%" }} />
          </Reveal>
        </div>
      </Container>
    </Sheet>
  );
}

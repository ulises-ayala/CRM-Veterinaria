import Link from "next/link";
import { PawPrint } from "lucide-react";
import { Container } from "./sheet";

const COLS = [
  { title: "Producto", links: [["#como-funciona", "Cómo funciona"], ["#modulos", "Módulos"], ["#para-la-clinica", "Para la clínica"], ["#para-los-duenos", "Para los dueños"], ["#preguntas", "Preguntas"]] },
  { title: "Demo", links: [["/login", "Panel de la clínica"], ["/c/san-roque/portal", "Portal de dueños"]] },
  { title: "Contacto", links: [["mailto:hola@huella.app", "hola@huella.app"]] },
] as const;

/** Footer de tinta con la marca gigante en trazo fino. */
export function Footer() {
  return (
    <footer className="night-scope mx-2 mb-2 mt-12 overflow-hidden rounded-[28px] bg-night pt-16 text-night-fg sm:mx-4 sm:mb-4 sm:mt-20 sm:rounded-[44px] sm:pt-24">
      <Container>
        <div className="flex flex-col gap-12 md:flex-row md:justify-between">
          <div className="max-w-xs">
            <span className="flex items-center gap-2.5">
              <span className="grid size-10 place-items-center rounded-full bg-night-fg text-night">
                <PawPrint className="size-[18px]" strokeWidth={1.75} aria-hidden />
              </span>
              <span className="font-display text-[22px] font-medium">Huella</span>
            </span>
            <p className="mt-5 text-[15px] leading-relaxed text-night-fg-2">Gestión integral para veterinarias de barrio: pacientes, agenda, internación, ventas, caja y avisos.</p>
          </div>
          <div className="grid grid-cols-2 gap-x-14 gap-y-10 sm:grid-cols-3">
            {COLS.map((c) => (
              <nav key={c.title} aria-label={c.title}>
                <p className="text-[13px] font-medium text-night-fg-2">{c.title}</p>
                <ul className="mt-4 space-y-2.5 text-[15px]">
                  {c.links.map(([href, label]) => (
                    <li key={href}>
                      {href.startsWith("#") || href.startsWith("mailto") ? (
                        <a href={href} className="rounded-sm text-night-fg transition-colors hover:text-brand">{label}</a>
                      ) : (
                        <Link href={href} className="rounded-sm text-night-fg transition-colors hover:text-brand">{label}</Link>
                      )}
                    </li>
                  ))}
                </ul>
              </nav>
            ))}
          </div>
        </div>
        <div className="mt-14 flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-6 text-[13px] text-night-fg-2 sm:mt-20">
          <p>Huella · gestión para veterinarias</p>
          <p>Demo con datos de ejemplo.</p>
        </div>
      </Container>
      <p
        aria-hidden
        className="footer-mark mt-6 select-none whitespace-nowrap text-center font-display text-[30vw] font-extralight leading-[0.78] tracking-[-0.055em] -mb-[0.1em] sm:mt-10 min-[1440px]:text-[432px]"
      >
        Huella
      </p>
    </footer>
  );
}

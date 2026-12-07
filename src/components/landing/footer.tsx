import Link from "next/link";
import { HuellaWordmark } from "@/components/ui/logo";
import { Container, Sheet } from "./sheet";

const COLS = [
  { title: "Producto", links: [["#como-funciona", "Cómo funciona"], ["#modulos", "Módulos"], ["#para-la-clinica", "Para la clínica"], ["#para-los-duenos", "Para los dueños"], ["#preguntas", "Preguntas"]] },
  { title: "Demo", links: [["/login", "Panel de la clínica"], ["/c/san-roque/portal", "Portal de dueños"]] },
  { title: "Contacto", links: [["mailto:hola@huella.app", "hola@huella.app"]] },
] as const;

export function Footer() {
  return (
    <Sheet tone="deep" className="overflow-hidden !pb-0 !pt-20 sm:!pt-28">
      <footer>
        <Container>
          <div className="flex flex-col gap-12 md:flex-row md:justify-between">
            <div className="max-w-xs">
              <HuellaWordmark />
              <p className="mt-4 text-[14px] leading-relaxed text-night-fg-2">Gestión integral para veterinarias de barrio: pacientes, agenda, internación, ventas, caja y avisos.</p>
            </div>
            <div className="grid grid-cols-2 gap-x-14 gap-y-10 sm:grid-cols-3">
              {COLS.map((c) => (
                <nav key={c.title} aria-label={c.title}>
                  <p className="text-[12px] font-semibold uppercase tracking-[0.08em] text-night-fg-2">{c.title}</p>
                  <ul className="mt-4 space-y-2.5 text-[15px]">
                    {c.links.map(([href, label]) => (
                      <li key={href}>
                        {href.startsWith("#") || href.startsWith("mailto") ? (
                          <a href={href} className="text-night-fg transition-colors hover:text-brand">{label}</a>
                        ) : (
                          <Link href={href} className="text-night-fg transition-colors hover:text-brand">{label}</Link>
                        )}
                      </li>
                    ))}
                  </ul>
                </nav>
              ))}
            </div>
          </div>
        </Container>
        <p aria-hidden className="font-display mt-16 select-none whitespace-nowrap text-center text-[31vw] font-bold leading-[0.72] tracking-[-0.06em] text-night-2 -mb-[0.13em] sm:mt-20">
          Huella
        </p>
      </footer>
    </Sheet>
  );
}

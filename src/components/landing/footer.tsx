import Link from "next/link";
import { CONTACT, contactWhatsAppUrl } from "@/lib/contact";
import { HuellaWordmark } from "@/components/ui/logo";
import { GitHubIcon } from "./bits/github-icon";
import { WhatsAppIcon } from "./bits/whatsapp-icon";
import { Container } from "./sheet";

const PRODUCT = [
  ["#producto", "Cómo funciona"],
  ["#veterinarias", "Para cada veterinaria"],
  ["#empezar", "Para empezar"],
  ["#planes", "Planes"],
  ["#preguntas", "Preguntas frecuentes"],
] as const;
const DEMO = [
  ["/login", "Panel de la clínica"],
  ["/c/san-roque/portal", "Portal de dueños"],
] as const;

const linkClass = "rounded-sm text-ink-2 transition-colors hover:text-ink";

/** Footer a todo el ancho, negro en los dos modos: es un subárbol `.dark`, así los tokens de texto ya vienen claros. */
export function Footer() {
  const wa = contactWhatsAppUrl();
  return (
    <footer className="dark mt-12 bg-[oklch(0.13_0.005_250)] text-ink sm:mt-20">
      <Container className="pb-28 pt-14 sm:pt-16">
        <div className="grid grid-cols-1 gap-12 md:grid-cols-[1.4fr_1fr_1fr_1fr]">
          <div className="max-w-sm">
            <HuellaWordmark />
            <p className="mt-4 text-[15px] leading-relaxed text-ink-2">Gestión integral para veterinarias: pacientes, agenda, internación, ventas, caja y avisos a los dueños.</p>
          </div>
          <nav aria-label="Producto">
            <p className="text-[13px] font-medium text-ink-3">Producto</p>
            <ul className="mt-4 space-y-2.5 text-[15px]">
              {PRODUCT.map(([href, label]) => (
                <li key={href}><a href={href} className={linkClass}>{label}</a></li>
              ))}
            </ul>
          </nav>
          <nav aria-label="Demo">
            <p className="text-[13px] font-medium text-ink-3">Demo</p>
            <ul className="mt-4 space-y-2.5 text-[15px]">
              {DEMO.map(([href, label]) => (
                <li key={href}><Link href={href} className={linkClass}>{label}</Link></li>
              ))}
            </ul>
          </nav>
          <nav aria-label="Contacto">
            <p className="text-[13px] font-medium text-ink-3">Contacto</p>
            <ul className="mt-4 space-y-2.5 text-[15px]">
              {wa && (
                <li>
                  <a href={wa} target="_blank" rel="noopener noreferrer" className={`${linkClass} inline-flex items-center gap-2`}>
                    <WhatsAppIcon className="size-4" /> WhatsApp
                  </a>
                </li>
              )}
              <li>
                <a href={CONTACT.github} target="_blank" rel="noopener noreferrer" className={`${linkClass} inline-flex items-center gap-2`}>
                  <GitHubIcon className="size-4" /> GitHub
                </a>
              </li>
            </ul>
          </nav>
        </div>
        <div className="mt-12 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-6 text-[13px] text-ink-3">
          <p>© {new Date().getFullYear()} Huella · Hecho en Argentina</p>
          <a href={CONTACT.github} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 rounded-sm transition-colors hover:text-ink">
            <GitHubIcon className="size-3.5" /> Desarrollado por {CONTACT.githubUser}
          </a>
        </div>
      </Container>
    </footer>
  );
}

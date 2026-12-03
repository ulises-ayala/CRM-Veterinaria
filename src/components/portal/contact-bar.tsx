import { MessageCircle, Phone } from "lucide-react";
import { buttonClass } from "@/components/ui/button";

/** Botón fijo de contacto a la clínica. Se muestra solo si hay algún medio cargado. */
export function ContactBar({ clinicName, whatsappHref, phone }: { clinicName: string; whatsappHref: string | null; phone: string | null }) {
  if (!whatsappHref && !phone) return null;
  const tel = phone ? `tel:${phone.replace(/[^\d+]/g, "")}` : null;
  return (
    <div className="fixed inset-x-0 bottom-0 z-30 px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3 [background:linear-gradient(to_top,var(--paper)_55%,transparent)] pointer-events-none">
      <nav aria-label={`Contactar a ${clinicName}`} className="pointer-events-auto mx-auto flex max-w-md gap-2.5 rounded-[1.1rem] border border-line bg-surface p-2 shadow-md">
        {whatsappHref && (
          <a href={whatsappHref} target="_blank" rel="noopener noreferrer" className={buttonClass("primary", "lg", "flex-1")}>
            <MessageCircle className="size-[18px]" aria-hidden /> Escribinos
          </a>
        )}
        {tel && (
          <a href={tel} className={buttonClass(whatsappHref ? "secondary" : "primary", "lg", whatsappHref ? "" : "flex-1")} aria-label={`Llamar a ${clinicName}`}>
            <Phone className="size-[18px]" aria-hidden />
            {!whatsappHref && "Llamar"}
          </a>
        )}
      </nav>
    </div>
  );
}

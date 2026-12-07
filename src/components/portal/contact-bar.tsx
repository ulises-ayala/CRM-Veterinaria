import { MessageCircle, Phone } from "lucide-react";
import { buttonClass } from "@/components/ui/button";
import { cn } from "@/lib/format";

/** Barra fija de contacto a la clínica: píldora de vidrio flotante (única superficie flotante del portal). */
export function ContactBar({ clinicName, whatsappHref, phone }: { clinicName: string; whatsappHref: string | null; phone: string | null }) {
  if (!whatsappHref && !phone) return null;
  const tel = phone ? `tel:${phone.replace(/[^\d+]/g, "")}` : null;
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-30 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
      <nav aria-label={`Contactar a ${clinicName}`} className="glass-strong pointer-events-auto mx-auto flex max-w-md items-center gap-1.5 rounded-full p-1.5 shadow-pop">
        {whatsappHref && (
          <a href={whatsappHref} target="_blank" rel="noopener noreferrer" className={buttonClass("primary", "lg", "h-14 flex-1 text-[16px]")}>
            <MessageCircle className="size-[18px]" strokeWidth={1.75} aria-hidden /> Escribinos
          </a>
        )}
        {tel && (
          <a
            href={tel}
            className={cn(buttonClass(whatsappHref ? "secondary" : "primary", "lg", "h-14 text-[16px]"), whatsappHref ? "w-14 !px-0" : "flex-1")}
            aria-label={`Llamar a ${clinicName}`}
          >
            <Phone className="size-[18px]" strokeWidth={1.75} aria-hidden />
            {!whatsappHref && "Llamar"}
          </a>
        )}
      </nav>
    </div>
  );
}

import { contactWhatsAppUrl } from "@/lib/contact";
import { WhatsAppIcon } from "./bits/whatsapp-icon";

/** Botón flotante de WhatsApp, siempre abajo a la derecha. Sin número configurado no se muestra. */
export function WhatsAppFloat() {
  const href = contactWhatsAppUrl();
  if (!href) return null;
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Escribinos por WhatsApp"
      className="group fixed bottom-4 right-4 z-50 flex h-14 items-center gap-2 rounded-full bg-[#25d366] pl-4 pr-4 text-snow shadow-[0_12px_30px_-8px_rgb(37_211_102/0.55),0_4px_12px_-4px_rgb(15_23_42/0.25)] transition-[transform,box-shadow] duration-200 ease-[var(--ease-out)] hover:-translate-y-0.5 active:scale-[0.97] sm:bottom-6 sm:right-6 sm:pr-5"
    >
      <WhatsAppIcon className="size-6" />
      <span className="hidden text-[15px] font-semibold sm:inline">Escribinos</span>
    </a>
  );
}

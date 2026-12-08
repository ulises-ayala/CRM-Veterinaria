/**
 * Contacto comercial de Huella (landing). WhatsApp en formato internacional sin "+" ni espacios:
 * 54 (Argentina) + 9 (celular) + característica sin 0 + número sin 15. Se puede pisar con
 * NEXT_PUBLIC_CONTACT_WHATSAPP (se lee al compilar).
 */
const DEFAULT_WHATSAPP = "5493704302195";

export const CONTACT = {
  github: "https://github.com/ulises-ayala",
  githubUser: "ulises-ayala",
  whatsapp: (process.env.NEXT_PUBLIC_CONTACT_WHATSAPP || DEFAULT_WHATSAPP).replace(/\D/g, ""),
} as const;

/** Link de WhatsApp con el mensaje ya escrito. Sin número configurado devuelve null. */
export function contactWhatsAppUrl(text = "¡Hola! Quiero saber más sobre Huella para mi veterinaria."): string | null {
  if (!CONTACT.whatsapp) return null;
  return `https://wa.me/${CONTACT.whatsapp}?text=${encodeURIComponent(text)}`;
}

"use client";

import * as React from "react";
import { Check, Copy, MessageCircle, RefreshCw, Smartphone } from "lucide-react";
import { toast } from "sonner";
import { Button, buttonClass, type ButtonProps } from "@/components/ui/button";
import { Dialog, DialogBody, DialogContent, DialogTrigger } from "@/components/ui/dialog";
import { createPortalLinkAction } from "@/server/actions/owners";
import { cn, whatsappLink } from "@/lib/format";

interface Link {
  url: string;
  svg: string;
}

/**
 * "Acceso al portal": genera un enlace personal para el dueño (sin email ni contraseña) y lo ofrece
 * de tres formas: WhatsApp a su celular, copiar, o QR para escanear en el mostrador.
 */
export function PortalAccessButton({
  ownerId,
  ownerFirstName,
  phone,
  clinicName,
  variant = "secondary",
  className,
}: {
  ownerId: string;
  ownerFirstName: string;
  phone: string | null;
  clinicName: string;
  variant?: ButtonProps["variant"];
  className?: string;
}) {
  const [open, setOpen] = React.useState(false);
  const [link, setLink] = React.useState<Link | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [pending, startTransition] = React.useTransition();
  const [copied, setCopied] = React.useState(false);

  const generate = React.useCallback(() => {
    setError(null);
    startTransition(async () => {
      const res = await createPortalLinkAction(ownerId);
      if (!res.ok) {
        setError(res.error);
        toast.error(res.error);
        return;
      }
      // El QR va siempre negro sobre blanco (en modo oscuro también): es lo que mejor leen las cámaras.
      // La librería del QR se baja recién al abrir el diálogo (no pesa en la ficha).
      const { default: QRCode } = await import("qrcode");
      const svg = await QRCode.toString(res.url, { type: "svg", margin: 0, errorCorrectionLevel: "M", color: { dark: "#111418", light: "#ffffff" } });
      setLink({ url: res.url, svg });
    });
  }, [ownerId]);

  // Se genera al abrir y se reutiliza mientras la página siga abierta (no hace falta uno por clic).
  React.useEffect(() => {
    if (open && !link && !pending && !error) generate();
  }, [open, link, pending, error, generate]);

  const message = link
    ? `¡Hola ${ownerFirstName}! Te dejamos tu acceso al portal de ${clinicName}: ahí ves las vacunas, los turnos y el historial de tus mascotas. Entrá desde este enlace (vale 7 días): ${link.url}`
    : "";
  const wa = link ? whatsappLink(phone, message) : null;

  async function copy() {
    if (!link) return;
    try {
      await navigator.clipboard.writeText(link.url);
      setCopied(true);
      toast.success("Enlace copiado");
      setTimeout(() => setCopied(false), 1800);
    } catch {
      toast.error("No pudimos copiar el enlace");
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant={variant} className={className}>
          <Smartphone className="size-4" strokeWidth={1.75} aria-hidden /> Acceso al portal
        </Button>
      </DialogTrigger>
      <DialogContent title="Acceso al portal" description={`Un enlace personal para ${ownerFirstName}: entra sin email ni contraseña.`}>
        <DialogBody className="pb-6">
          <div className="flex flex-col items-center gap-5 sm:flex-row sm:items-start">
            <figure className="shrink-0 text-center">
              <div className="grid size-[176px] place-items-center rounded-[22px] border border-edge bg-snow p-3.5">
                {link ? (
                  <div className="size-full [&>svg]:size-full" role="img" aria-label="Código QR del enlace al portal" dangerouslySetInnerHTML={{ __html: link.svg }} />
                ) : error ? (
                  <p className="px-2 text-center text-[13px] text-danger-ink">No se pudo generar</p>
                ) : (
                  <div className="size-full animate-pulse rounded-[10px] bg-[#eceef1] motion-reduce:animate-none" role="status" aria-label="Generando enlace" />
                )}
              </div>
              <figcaption className="mt-2 text-[12.5px] text-ink-3">Escaneá con la cámara del celular</figcaption>
            </figure>

            <div className="flex w-full min-w-0 flex-col gap-2.5">
              {!link ? (
                <Button size="lg" className="w-full" disabled>
                  <MessageCircle className="size-4" strokeWidth={1.75} aria-hidden /> Enviar por WhatsApp
                </Button>
              ) : wa ? (
                <a href={wa} target="_blank" rel="noopener noreferrer" className={buttonClass("primary", "lg", "w-full")} onClick={() => toast.success(`Abrimos WhatsApp con el enlace para ${ownerFirstName}`)}>
                  <MessageCircle className="size-4" strokeWidth={1.75} aria-hidden /> Enviar por WhatsApp
                </a>
              ) : (
                <p className="rounded-control bg-sunken px-3.5 py-2.5 text-[13px] text-ink-2">
                  {phone ? "El teléfono cargado no parece un celular: copiá el enlace o mostrale el QR." : "Sin celular cargado: copiá el enlace o mostrale el QR."}
                </p>
              )}
              <Button variant="secondary" size="lg" className="w-full" onClick={copy} disabled={!link}>
                {copied ? <Check className="size-4 text-ok" aria-hidden /> : <Copy className="size-4" strokeWidth={1.75} aria-hidden />}
                {copied ? "Copiado" : "Copiar enlace"}
              </Button>
              {error && (
                <Button variant="ghost" size="md" onClick={generate} disabled={pending}>
                  <RefreshCw className={cn("size-4", pending && "animate-spin")} strokeWidth={1.75} aria-hidden /> Reintentar
                </Button>
              )}
              <ul className="mt-1 space-y-1.5 text-[13px] leading-snug text-ink-2">
                <li>Vale 7 días y se usa una sola vez.</li>
                <li>Después queda adentro desde ese celular, sin volver a pedirlo.</li>
                <li>Si lo pierde, generale otro desde acá.</li>
              </ul>
            </div>
          </div>
        </DialogBody>
      </DialogContent>
    </Dialog>
  );
}

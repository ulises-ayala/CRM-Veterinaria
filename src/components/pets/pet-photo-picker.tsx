"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Camera, ImagePlus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { DropdownContent, DropdownItem, DropdownMenu, DropdownSeparator, DropdownTrigger } from "@/components/ui/dropdown";
import { PetPhoto, type PetPhotoSize } from "@/components/ui/pet-photo";
import { downscaleImage } from "@/lib/client-image";
import { cn } from "@/lib/format";
import { removePetPhotoAction, uploadPetPhotoAction } from "@/server/actions/pet-photos";

const TOUCH = "h-11 sm:h-10";

type Override = { base: string | null; value: string | null };

/**
 * Lógica compartida de la foto de una mascota existente: elige/saca una foto, la reduce en el cliente,
 * muestra una vista previa al instante y la sube. La vista previa vale mientras la foto del servidor
 * (`photoUrl`) siga siendo la de antes; cuando llega la nueva tras el refresh, se descarta sola.
 */
export function usePetPhoto(petId: string, photoUrl: string | null | undefined) {
  const router = useRouter();
  const [busy, setBusy] = React.useState(false);
  const [override, setOverride] = React.useState<Override | null>(null);
  const cameraRef = React.useRef<HTMLInputElement>(null);
  const galleryRef = React.useRef<HTMLInputElement>(null);
  const base = photoUrl ?? null;
  const shown = override && override.base === base ? override.value : base;

  React.useEffect(() => {
    return () => {
      if (override?.value?.startsWith("blob:")) URL.revokeObjectURL(override.value);
    };
  }, [override]);

  async function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const input = e.target;
    const original = input.files?.[0];
    input.value = ""; // permite volver a elegir la misma foto
    if (!original) return;
    setBusy(true);
    try {
      const file = await downscaleImage(original);
      setOverride({ base, value: URL.createObjectURL(file) });
      const fd = new FormData();
      fd.set("photo", file);
      const res = await uploadPetPhotoAction(petId, fd);
      if (!res.ok) {
        setOverride(null);
        toast.error(res.error);
        return;
      }
      toast.success("Foto guardada");
      router.refresh();
    } catch {
      setOverride(null);
      toast.error("No pudimos subir la foto. Revisá tu conexión y probá de nuevo.");
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    setBusy(true);
    try {
      const res = await removePetPhotoAction(petId);
      if (!res.ok) return void toast.error(res.error);
      setOverride({ base, value: null });
      toast.success("Foto quitada");
      router.refresh();
    } catch {
      toast.error("No pudimos quitar la foto. Probá de nuevo.");
    } finally {
      setBusy(false);
    }
  }

  const inputs = (
    <>
      <input ref={cameraRef} type="file" accept="image/*" capture="environment" onChange={onFile} className="sr-only" tabIndex={-1} aria-hidden data-testid="pet-photo-camera-input" />
      <input ref={galleryRef} type="file" accept="image/*" onChange={onFile} className="sr-only" tabIndex={-1} aria-hidden data-testid="pet-photo-gallery-input" />
    </>
  );

  return {
    shown,
    busy,
    inputs,
    hasPhoto: !!shown,
    openCamera: () => cameraRef.current?.click(),
    openGallery: () => galleryRef.current?.click(),
    remove,
  };
}

function BusyVeil({ busy }: { busy: boolean }) {
  return busy ? (
    <span className="absolute inset-0 z-10 grid place-items-center rounded-[inherit] bg-black/30" role="status" aria-label="Subiendo foto">
      <span className="size-6 animate-spin rounded-full border-2 border-white/40 border-t-white" />
    </span>
  ) : null;
}

/** Foto grande de la ficha: al tocarla abre un menú con Sacar foto / Elegir de la galería / Quitar foto. */
export function PetPhotoMenu({
  petId,
  name,
  species,
  photoUrl,
  size = "hero",
  className,
}: {
  petId: string;
  name: string;
  species: string;
  photoUrl: string | null;
  size?: PetPhotoSize;
  className?: string;
}) {
  const p = usePetPhoto(petId, photoUrl);
  return (
    <>
      <DropdownMenu>
        <DropdownTrigger asChild>
          <button
            type="button"
            disabled={p.busy}
            aria-label={`Cambiar la foto de ${name}`}
            className="group relative block w-fit shrink-0 rounded-3xl outline-none transition-transform duration-150 active:scale-[0.98] focus-visible:ring-[3px] focus-visible:ring-brand/50 motion-reduce:transition-none"
          >
            <PetPhoto species={species} photoUrl={p.shown} name={name} size={size} priority className={className} />
            <BusyVeil busy={p.busy} />
            <span
              aria-hidden
              className="absolute bottom-2.5 right-2.5 z-20 grid size-11 place-items-center rounded-full bg-surface text-ink shadow-pop ring-1 ring-black/5 transition-transform duration-150 group-hover:scale-105"
            >
              <Camera className="size-5" strokeWidth={1.75} />
            </span>
          </button>
        </DropdownTrigger>
        <DropdownContent align="start" className="min-w-[230px]">
          <DropdownItem className="min-h-11 sm:min-h-0" onSelect={p.openCamera}>
            <Camera aria-hidden strokeWidth={1.75} /> Sacar foto
          </DropdownItem>
          <DropdownItem className="min-h-11 sm:min-h-0" onSelect={p.openGallery}>
            <ImagePlus aria-hidden strokeWidth={1.75} /> Elegir de la galería
          </DropdownItem>
          {p.hasPhoto && (
            <>
              <DropdownSeparator />
              <DropdownItem danger className="min-h-11 sm:min-h-0" onSelect={() => void p.remove()}>
                <Trash2 aria-hidden strokeWidth={1.75} /> Quitar foto
              </DropdownItem>
            </>
          )}
        </DropdownContent>
      </DropdownMenu>
      {p.inputs}
    </>
  );
}

/** Bloque de foto para el diálogo de edición: la foto actual + botones. Sube al instante. */
export function PetPhotoPicker({ petId, name, species, photoUrl }: { petId: string; name: string; species: string; photoUrl: string | null }) {
  const p = usePetPhoto(petId, photoUrl);
  return (
    <div className="flex items-start gap-4">
      <span className="relative shrink-0">
        <PetPhoto species={species} photoUrl={p.shown} name={name} size="xl" className="!size-20 !rounded-2xl sm:!size-20" />
        <BusyVeil busy={p.busy} />
      </span>
      <div className="min-w-0">
        <p className="mb-2 text-[13px] font-medium text-ink-2">Foto</p>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" size="md" className={TOUCH} disabled={p.busy} onClick={p.openCamera}>
            <Camera className="size-4" aria-hidden strokeWidth={1.75} /> Sacar foto
          </Button>
          <Button variant="secondary" size="md" className={TOUCH} disabled={p.busy} onClick={p.openGallery}>
            <ImagePlus className="size-4" aria-hidden strokeWidth={1.75} /> Elegir de la galería
          </Button>
          {p.hasPhoto && (
            <Button variant="ghost" size="md" className={TOUCH} disabled={p.busy} onClick={() => void p.remove()}>
              <Trash2 className="size-4" aria-hidden strokeWidth={1.75} /> Quitar foto
            </Button>
          )}
        </div>
        <p className="mt-1.5 text-[13px] text-ink-3">Sin foto se muestra el ícono de la especie.</p>
      </div>
      {p.inputs}
    </div>
  );
}

/** Foto opcional en el alta: la mascota todavía no existe, así que el archivo queda en memoria. */
export function NewPetPhotoField({
  species,
  file,
  onChange,
  disabled,
}: {
  species: string | null;
  file: File | null;
  onChange: (f: File | null) => void;
  disabled?: boolean;
}) {
  const cameraRef = React.useRef<HTMLInputElement>(null);
  const galleryRef = React.useRef<HTMLInputElement>(null);
  const [processing, setProcessing] = React.useState(false);
  const preview = React.useMemo(() => (file ? URL.createObjectURL(file) : null), [file]);
  React.useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);

  async function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const input = e.target;
    const original = input.files?.[0];
    input.value = "";
    if (!original) return;
    setProcessing(true);
    try {
      onChange(await downscaleImage(original));
    } finally {
      setProcessing(false);
    }
  }

  return (
    <div className="flex items-start gap-4">
      <span className="relative shrink-0">
        <PetPhoto species={species ?? "OTHER"} photoUrl={preview} size="xl" className="!size-20 !rounded-2xl sm:!size-20" />
        <BusyVeil busy={processing} />
      </span>
      <div className="min-w-0">
        <p className="mb-2 text-[13px] font-medium text-ink-2">Foto (opcional)</p>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" size="md" className={TOUCH} disabled={disabled || processing} onClick={() => cameraRef.current?.click()}>
            <Camera className="size-4" aria-hidden strokeWidth={1.75} /> Sacar foto
          </Button>
          <Button variant="secondary" size="md" className={TOUCH} disabled={disabled || processing} onClick={() => galleryRef.current?.click()}>
            <ImagePlus className="size-4" aria-hidden strokeWidth={1.75} /> Elegir de la galería
          </Button>
          {file && (
            <Button variant="ghost" size="md" className={cn(TOUCH)} disabled={disabled || processing} onClick={() => onChange(null)}>
              <Trash2 className="size-4" aria-hidden strokeWidth={1.75} /> Quitar foto
            </Button>
          )}
        </div>
      </div>
      <input ref={cameraRef} type="file" accept="image/*" capture="environment" onChange={onFile} className="sr-only" tabIndex={-1} aria-hidden data-testid="new-pet-photo-camera-input" />
      <input ref={galleryRef} type="file" accept="image/*" onChange={onFile} className="sr-only" tabIndex={-1} aria-hidden data-testid="new-pet-photo-gallery-input" />
    </div>
  );
}

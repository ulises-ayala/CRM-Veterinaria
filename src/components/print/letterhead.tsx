import type { Clinic } from "@prisma/client";

/** Membrete con los datos de la clínica (todo sale de la tabla Clinic). */
export function Letterhead({ clinic, title, issued }: { clinic: Pick<Clinic, "name" | "logoUrl" | "address" | "phone" | "email">; title: string; issued: string }) {
  const contact = [clinic.address, clinic.phone, clinic.email].filter(Boolean);
  return (
    <header className="print-avoid flex flex-col-reverse items-start justify-between gap-3 border-b-2 border-brand pb-4 sm:flex-row sm:gap-6 print:flex-row print:gap-6">
      <div className="flex min-w-0 items-center gap-3.5">
        {clinic.logoUrl && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={clinic.logoUrl} alt="" className="size-14 shrink-0 rounded-lg object-cover" />
        )}
        <div className="min-w-0">
          <p className="font-display text-[24px] font-semibold leading-tight tracking-[-0.025em]">{clinic.name}</p>
          {contact.length > 0 && <p className="mt-0.5 text-[12.5px] text-ink-2">{contact.join("  ·  ")}</p>}
        </div>
      </div>
      <div className="shrink-0 sm:text-right print:text-right">
        <p className="text-[11.5px] font-semibold uppercase tracking-[0.1em] text-brand-800">{title}</p>
        <p className="tnum mt-1 text-[12.5px] text-ink-2">Emitido el {issued}</p>
      </div>
    </header>
  );
}

export function SignatureBlock({ name, role }: { name?: string | null; role?: string }) {
  return (
    <div className="print-avoid mt-14 flex items-start justify-between gap-10">
      <div className="flex-1 text-center">
        <div className="h-px bg-ink" />
        <p className="mt-1.5 text-[12px] font-medium">{name || "Firma del profesional"}</p>
        <p className="text-[12px] text-ink-3">{role ?? "Firma y matrícula"}</p>
      </div>
      <div className="flex-1 text-center">
        <div className="h-px bg-ink" />
        <p className="mt-1.5 text-[12px] font-medium">Sello de la clínica</p>
      </div>
    </div>
  );
}

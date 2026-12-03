import { LogOut, PawPrint } from "lucide-react";
import { Button } from "@/components/ui/button";

/** Marca de la clínica, protagonista del portal: logo + nombre arriba. */
export function ClinicHeader({
  name,
  logoUrl,
  logout,
}: {
  name: string;
  logoUrl: string | null;
  /** Server Action de cierre de sesión; solo se muestra si hay sesión de dueño. */
  logout?: () => Promise<void>;
}) {
  return (
    <header className="mx-auto flex w-full max-w-2xl items-center gap-3.5 px-5 pb-2 pt-6 sm:pt-9">
      {logoUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={logoUrl} alt="" width={48} height={48} className="size-12 shrink-0 rounded-[0.95rem] object-cover shadow-sm" />
      ) : (
        <span className="grid size-12 shrink-0 place-items-center rounded-[0.95rem] bg-brand text-brand-fg shadow-[inset_0_1px_0_oklch(1_0_0/0.18),var(--elev-sm)]">
          <PawPrint className="size-6" strokeWidth={2.1} aria-hidden />
        </span>
      )}
      <div className="min-w-0 flex-1">
        <p className="line-clamp-2 font-display text-[20px] font-semibold leading-tight tracking-tight">{name}</p>
        <p className="text-[13px] text-ink-2">Portal de mascotas</p>
      </div>
      {logout && (
        <form action={logout}>
          <Button type="submit" variant="ghost" size="sm" aria-label="Salir del portal">
            <LogOut className="size-4" aria-hidden /> Salir
          </Button>
        </form>
      )}
    </header>
  );
}

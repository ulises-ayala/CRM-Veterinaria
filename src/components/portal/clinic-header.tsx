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
    <header className="mx-auto flex w-full max-w-2xl items-center gap-3 px-5 pb-3 pt-5 sm:pt-8">
      {logoUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={logoUrl} alt="" width={44} height={44} className="size-11 shrink-0 rounded-xl object-cover" />
      ) : (
        <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-night text-brand">
          <PawPrint className="size-[22px]" strokeWidth={2.1} aria-hidden />
        </span>
      )}
      <div className="min-w-0 flex-1">
        <p className="line-clamp-2 font-display text-[19px] font-semibold leading-tight tracking-tight">{name}</p>
        <p className="text-[12px] font-semibold uppercase tracking-[0.08em] text-ink-3">Portal de mascotas</p>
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

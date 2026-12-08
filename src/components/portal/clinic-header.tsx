import { LogOut, PawPrint } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ThemeToggle } from "@/components/theme/theme-toggle";

/** Marca de la clínica, protagonista del portal: logo + nombre arriba, en una píldora de vidrio. */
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
    <header className="mx-auto flex w-full max-w-2xl items-center gap-2 px-3 pb-2 pt-3 sm:px-5 sm:pt-6">
      <div className="glass-strong flex min-w-0 flex-1 items-center gap-3 rounded-full p-1.5 pr-4">
        {logoUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={logoUrl} alt="" width={44} height={44} className="size-11 shrink-0 rounded-full object-cover" />
        ) : (
          <span className="grid size-11 shrink-0 place-items-center rounded-full bg-brand text-brand-fg">
            <PawPrint className="size-5" strokeWidth={1.75} aria-hidden />
          </span>
        )}
        <div className="min-w-0 flex-1">
          <p className="truncate text-[16px] font-semibold leading-tight tracking-[-0.01em]">{name}</p>
          <p className="text-[12.5px] leading-tight text-ink-2">Portal de mascotas</p>
        </div>
      </div>
      <ThemeToggle className="size-14" />
      {logout && (
        <form action={logout}>
          <Button type="submit" variant="secondary" aria-label="Salir del portal" className="h-14 gap-1.5 px-4 sm:px-5">
            <LogOut className="size-4" strokeWidth={1.75} aria-hidden /> Salir
          </Button>
        </form>
      )}
    </header>
  );
}

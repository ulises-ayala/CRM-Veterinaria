import { Skeleton } from "@/components/ui/skeleton";

/** Esqueleto de Recordatorios: título y grupos en paneles de vidrio. */
export default function Loading() {
  return (
    <div aria-busy aria-label="Cargando recordatorios">
      <div className="mb-8 flex items-end justify-between gap-4">
        <div className="space-y-3"><Skeleton className="h-12 w-72 max-w-full sm:h-14" /><Skeleton className="h-4 w-96 max-w-full" /></div>
        <Skeleton className="h-10 w-44 !rounded-full" />
      </div>
      <div className="space-y-3 sm:space-y-4">
        {Array.from({ length: 2 }).map((_, g) => (
          <div key={g} className="glass rounded-card px-5 pb-3 pt-5 sm:px-6 sm:pt-6">
            <Skeleton className="mb-2 h-6 w-40" />
            <Skeleton className="mb-4 h-3 w-56" />
            <div className="divide-y divide-line border-t border-line">
              {Array.from({ length: 3 }).map((_, i) => (
                <div key={i} className="flex items-center gap-4 py-4">
                  <Skeleton className="size-14 !rounded-xl" />
                  <div className="flex-1 space-y-2"><Skeleton className="h-4 w-56 max-w-full" /><Skeleton className="h-3 w-40" /></div>
                  <Skeleton className="hidden h-7 w-24 !rounded-full sm:block" /><Skeleton className="h-8 w-24 !rounded-full" />
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

import { Skeleton } from "@/components/ui/skeleton";

/** Esqueleto de la ficha: cabecera en panel de vidrio + dos columnas de paneles. */
export default function Loading() {
  return (
    <div aria-busy aria-label="Cargando la ficha">
      <Skeleton className="mb-4 h-9 w-28 !rounded-full" />
      <div className="glass mb-4 rounded-[28px]">
        <div className="flex flex-col gap-5 p-4 sm:flex-row sm:gap-7 sm:p-6">
          <Skeleton className="size-44 !rounded-[22px] sm:size-56" />
          <div className="flex flex-1 flex-col">
            <div className="flex gap-1.5"><Skeleton className="h-7 w-32 !rounded-full" /><Skeleton className="h-7 w-24 !rounded-full" /></div>
            <Skeleton className="mt-4 h-14 w-56" />
            <Skeleton className="mt-3 h-4 w-40" />
            <div className="mt-6 grid grid-cols-2 gap-4 border-t border-line pt-5 sm:mt-auto xl:grid-cols-4">
              {Array.from({ length: 4 }).map((_, i) => <div key={i} className="space-y-2"><Skeleton className="h-3 w-14" /><Skeleton className="h-7 w-20" /></div>)}
            </div>
          </div>
        </div>
        <div className="flex flex-wrap gap-2 border-t border-line px-4 py-3 sm:px-6 sm:py-4">
          {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-10 w-32 !rounded-full" />)}
        </div>
      </div>
      <div className="grid gap-3 sm:gap-4 lg:grid-cols-[1fr_380px]">
        <div className="glass rounded-card p-5 sm:p-6">
          <Skeleton className="mb-5 h-6 w-40" />
          <div className="space-y-6">
            {Array.from({ length: 4 }).map((_, i) => <div key={i} className="flex gap-4"><Skeleton className="size-9 !rounded-full" /><div className="flex-1 space-y-2"><Skeleton className="h-4 w-48 max-w-full" /><Skeleton className="h-3 w-64 max-w-full" /></div></div>)}
          </div>
        </div>
        <div className="space-y-3 sm:space-y-4">
          <div className="glass h-56 rounded-card p-5"><Skeleton className="h-6 w-36" /></div>
          <div className="glass h-64 rounded-card p-5"><Skeleton className="h-6 w-24" /></div>
        </div>
      </div>
    </div>
  );
}

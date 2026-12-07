import { Skeleton } from "@/components/ui/skeleton";

/** Esqueleto del inicio: saludo + fila de acento e indicadores + dos paneles. */
export default function Loading() {
  return (
    <div aria-busy aria-label="Cargando el inicio">
      <Skeleton className="mb-3 h-3 w-40 lg:hidden" />
      <Skeleton className="h-12 w-[26rem] max-w-full sm:h-14" />
      <Skeleton className="mt-4 h-4 w-80 max-w-full" />
      <div className="mt-5 flex flex-wrap gap-2">
        {Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-9 w-44 !rounded-full" />)}
      </div>

      <div className="mt-6 grid grid-cols-1 gap-3 sm:mt-8 sm:gap-4 lg:grid-cols-2">
        <div className="glass min-h-[248px] rounded-[28px] p-6">
          <Skeleton className="h-5 w-36" />
          <div className="mt-6 flex items-center gap-5">
            <Skeleton className="size-24 !rounded-[22px] sm:size-28" />
            <div className="flex-1 space-y-3"><Skeleton className="h-12 w-32" /><Skeleton className="h-5 w-40" /><Skeleton className="h-3 w-48 max-w-full" /></div>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="glass flex min-h-[132px] flex-col justify-between rounded-card p-4 sm:p-5">
              <div className="flex items-start justify-between"><Skeleton className="h-3 w-20" /><Skeleton className="size-9 !rounded-full" /></div>
              <div className="space-y-2"><Skeleton className="h-9 w-16" /><Skeleton className="h-3 w-24" /></div>
            </div>
          ))}
        </div>
      </div>

      <div className="mt-3 grid grid-cols-1 gap-3 sm:mt-4 sm:gap-4 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        {Array.from({ length: 2 }).map((_, c) => (
          <div key={c} className="glass rounded-card p-5 sm:p-6">
            <div className="mb-5 flex items-center justify-between"><Skeleton className="h-6 w-40" /><Skeleton className="h-9 w-28 !rounded-full" /></div>
            <div className="space-y-4">
              {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="flex items-center gap-3"><Skeleton className="size-11 !rounded-xl" /><div className="flex-1 space-y-2"><Skeleton className="h-4 w-40 max-w-full" /><Skeleton className="h-3 w-28" /></div></div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

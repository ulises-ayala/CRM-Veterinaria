import { Skeleton } from "@/components/ui/skeleton";

/** Esqueleto de Mascotas: título, barra de filtros en vidrio y grilla de tarjetas. */
export default function Loading() {
  return (
    <div aria-busy aria-label="Cargando mascotas">
      <div className="mb-8 flex items-end justify-between gap-4">
        <Skeleton className="h-12 w-56 sm:h-14" />
        <Skeleton className="h-10 w-40 !rounded-full" />
      </div>
      <div className="glass mb-4 rounded-card p-3 sm:p-4">
        <div className="flex flex-col gap-3 xl:flex-row xl:items-center">
          <Skeleton className="h-11 w-full !rounded-full xl:max-w-md" />
          <div className="flex flex-wrap gap-2 xl:ml-auto">
            {Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-8 w-20 !rounded-full" />)}
          </div>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3 xl:grid-cols-4">
        {Array.from({ length: 8 }).map((_, i) => (
          <div key={i} className="glass rounded-card p-2">
            <Skeleton className="aspect-[5/4] w-full !rounded-[16px]" />
            <div className="space-y-2 px-2 pb-2 pt-3.5"><Skeleton className="h-5 w-24" /><Skeleton className="h-3 w-32 max-w-full" /><Skeleton className="h-3 w-20" /></div>
          </div>
        ))}
      </div>
    </div>
  );
}

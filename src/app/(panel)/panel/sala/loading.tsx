import { Skeleton } from "@/components/ui/skeleton";

/** Esqueleto de la sala: título, barra de vista en vidrio y una columna-panel por área. */
export default function Loading() {
  return (
    <div aria-busy aria-label="Cargando la sala de espera">
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-3"><Skeleton className="h-12 w-72 max-w-full sm:h-14" /><Skeleton className="h-4 w-64 max-w-full" /></div>
        <div className="flex gap-2.5"><Skeleton className="h-12 w-52 !rounded-full" /><Skeleton className="h-12 w-36 !rounded-full" /></div>
      </div>
      <div className="glass mb-4 rounded-card p-2.5"><Skeleton className="h-9 w-64 !rounded-full" /></div>
      <div className="grid gap-3 sm:gap-4 md:grid-cols-2 xl:grid-cols-3">
        {Array.from({ length: 3 }).map((_, i) => (
          <div key={i} className="glass space-y-2 rounded-card p-3 sm:p-4">
            <Skeleton className="mx-1.5 mb-3 h-6 w-40" />
            <Skeleton className="h-32 w-full !rounded-[18px]" />
            <Skeleton className="h-32 w-full !rounded-[18px]" />
          </div>
        ))}
      </div>
    </div>
  );
}

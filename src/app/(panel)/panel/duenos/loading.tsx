import { Skeleton } from "@/components/ui/skeleton";

/** Esqueleto de Dueños: título, barra de búsqueda en vidrio y lista en un panel. */
export default function Loading() {
  return (
    <div aria-busy aria-label="Cargando dueños">
      <div className="mb-8 flex items-end justify-between gap-4">
        <Skeleton className="h-12 w-52 sm:h-14" />
        <Skeleton className="h-10 w-36 !rounded-full" />
      </div>
      <div className="glass mb-4 rounded-card p-3 sm:p-4">
        <Skeleton className="h-11 w-full !rounded-full xl:max-w-md" />
      </div>
      <div className="glass divide-y divide-line rounded-card">
        {Array.from({ length: 7 }).map((_, i) => (
          <div key={i} className="flex items-center gap-4 px-5 py-4">
            <Skeleton className="size-10 !rounded-full" />
            <div className="flex-1 space-y-2"><Skeleton className="h-4 w-48 max-w-full" /><Skeleton className="h-3 w-32" /></div>
            <Skeleton className="size-10 !rounded-full" />
          </div>
        ))}
      </div>
    </div>
  );
}

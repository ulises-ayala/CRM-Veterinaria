import { Skeleton } from "@/components/ui/skeleton";

/** Esqueleto de la agenda: título, barra de navegación en vidrio y la grilla en un panel. */
export default function Loading() {
  return (
    <div aria-busy aria-label="Cargando la agenda">
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-3"><Skeleton className="h-12 w-52 sm:h-14" /><Skeleton className="h-4 w-64 max-w-full" /></div>
        <Skeleton className="h-12 w-40 !rounded-full" />
      </div>
      <div className="glass mb-4 rounded-card">
        <div className="flex flex-wrap items-center gap-3 p-3 sm:px-4">
          <Skeleton className="size-10 !rounded-full" /><Skeleton className="size-10 !rounded-full" /><Skeleton className="h-10 w-16 !rounded-full" />
          <Skeleton className="h-7 w-56 max-w-full" />
          <Skeleton className="ml-auto h-10 w-52 !rounded-full" />
        </div>
        <div className="flex gap-4 border-t border-line px-3 py-2.5 sm:px-4"><Skeleton className="h-9 w-56" /><Skeleton className="h-9 w-48" /></div>
      </div>
      <div className="glass space-y-3 rounded-card p-4">
        {Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-14 w-full" />)}
      </div>
    </div>
  );
}

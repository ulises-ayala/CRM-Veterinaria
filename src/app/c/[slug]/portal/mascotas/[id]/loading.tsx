import { Skeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <main className="py-6" aria-busy="true" aria-label="Cargando">
      <Skeleton className="h-5 w-28" />
      <Skeleton className="mt-3 h-[120px] w-full rounded-[20px] sm:h-[152px]" />
      <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-4 sm:gap-3">
        {[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-[84px] rounded-card" />)}
      </div>
      <Skeleton className="mt-6 h-48 w-full rounded-card" />
    </main>
  );
}

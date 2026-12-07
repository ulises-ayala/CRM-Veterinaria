import { Skeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <main className="py-5 sm:py-7" aria-busy="true" aria-label="Cargando">
      <Skeleton className="h-10 w-36 rounded-full" />
      <div className="glass mt-3 rounded-[30px] p-2">
        <Skeleton className="aspect-[4/3] w-full rounded-[24px] sm:aspect-[16/10]" />
      </div>
      <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
        {[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-[96px] rounded-[24px]" />)}
      </div>
      <Skeleton className="mt-6 h-[60px] w-full rounded-full" />
      <Skeleton className="mt-3 h-48 w-full rounded-[28px]" />
    </main>
  );
}

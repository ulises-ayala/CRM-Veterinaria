import { Skeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <main className="py-5 sm:py-8" aria-busy="true" aria-label="Cargando">
      <div className="px-2 sm:px-0">
        <Skeleton className="h-11 w-3/4 rounded-full" />
        <Skeleton className="mt-3 h-5 w-1/2 rounded-full" />
      </div>
      <div className="mt-6 grid gap-3 sm:mt-8 sm:grid-cols-2">
        {[0, 1].map((i) => (
          <div key={i} className="glass rounded-[28px] p-2">
            <Skeleton className="aspect-[4/3] w-full rounded-[22px]" />
            <div className="space-y-2 px-3 pb-3 pt-4"><Skeleton className="h-8 w-2/5 rounded-full" /><Skeleton className="h-4 w-3/5 rounded-full" /></div>
            <Skeleton className="h-14 w-full rounded-[22px]" />
          </div>
        ))}
      </div>
    </main>
  );
}

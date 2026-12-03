import { Skeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <main className="py-8" aria-busy="true" aria-label="Cargando">
      <Skeleton className="h-10 w-3/4" />
      <Skeleton className="mt-3 h-5 w-1/2" />
      <div className="mt-7 space-y-4">
        {[0, 1].map((i) => (
          <div key={i} className="rounded-[1.4rem] border border-line bg-surface p-4">
            <div className="flex items-center gap-4">
              <Skeleton className="size-14 rounded-[1.1rem]" />
              <div className="flex-1 space-y-2"><Skeleton className="h-7 w-2/5" /><Skeleton className="h-4 w-3/5" /></div>
            </div>
            <Skeleton className="mt-4 h-16 w-full rounded-[0.95rem]" />
          </div>
        ))}
      </div>
    </main>
  );
}

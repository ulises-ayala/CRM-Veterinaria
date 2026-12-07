import { Skeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <div aria-busy>
      <Skeleton className="mb-3 h-12 w-48" />
      <Skeleton className="mb-8 h-4 w-96 max-w-full" />
      <Skeleton className="mb-6 h-10 w-56 !rounded-full" />
      <div className="mb-7 flex gap-2">
        {Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-9 w-24 !rounded-full" />)}
      </div>
      <Skeleton className="mb-6 h-11 w-full !rounded-full" />
      {Array.from({ length: 2 }).map((_, g) => (
        <div key={g} className="glass mb-3 rounded-card">
          <div className="flex items-center justify-between border-b border-line px-5 py-4 sm:px-6">
            <Skeleton className="h-5 w-56" />
            <Skeleton className="h-6 w-28" />
          </div>
          <div className="divide-y divide-line px-5 py-1.5 sm:px-6">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="flex items-center gap-3.5 py-3">
                <Skeleton className="size-10 !rounded-full" />
                <div className="flex-1 space-y-2"><Skeleton className="h-4 w-48" /><Skeleton className="h-3 w-64 max-w-full" /></div>
                <Skeleton className="h-5 w-20" />
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

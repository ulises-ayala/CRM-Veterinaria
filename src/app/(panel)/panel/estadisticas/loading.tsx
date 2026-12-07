import { Skeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <div aria-busy>
      <Skeleton className="mb-3 h-12 w-64" />
      <Skeleton className="mb-8 h-4 w-96 max-w-full" />
      <Skeleton className="mb-5 h-11 w-72 !rounded-full" />
      <div className="mb-8 flex gap-1.5 overflow-hidden">
        {Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-9 w-24 shrink-0 !rounded-full" />)}
      </div>
      <Skeleton className="mb-4 h-8 w-64" />
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="glass rounded-card p-5">
            <Skeleton className="h-4 w-28" />
            <Skeleton className="mt-4 h-9 w-20" />
            <Skeleton className="mt-4 h-3.5 w-36" />
          </div>
        ))}
      </div>
      <div className="mt-3 grid gap-3 lg:grid-cols-2">
        <div className="glass space-y-5 rounded-card p-6">
          <Skeleton className="h-6 w-48" />
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="space-y-2">
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-1.5 w-full !rounded-full" />
            </div>
          ))}
        </div>
        <div className="glass rounded-card p-6">
          <Skeleton className="h-6 w-56" />
          <Skeleton className="mt-6 h-56 w-full" />
        </div>
      </div>
    </div>
  );
}

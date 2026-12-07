import { Skeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <div aria-busy>
      <Skeleton className="mb-3 h-12 w-64" />
      <Skeleton className="mb-8 h-4 w-96 max-w-full" />
      <Skeleton className="mb-6 h-10 w-72 !rounded-full" />
      <div className="mb-8 flex gap-2">
        {Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-9 w-24 !rounded-full" />)}
      </div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-32 w-full !rounded-card" />)}
      </div>
      <div className="mt-12 grid gap-10 lg:grid-cols-2">
        <div className="space-y-4">{Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-6 w-full" />)}</div>
        <Skeleton className="h-56 w-full" />
      </div>
    </div>
  );
}

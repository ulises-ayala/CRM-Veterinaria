import { Skeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <div aria-busy>
      <Skeleton className="mb-6 h-10 w-96 max-w-full !rounded-full" />
      <Skeleton className="mb-3 h-12 w-56" />
      <Skeleton className="mb-8 h-4 w-96 max-w-full" />
      <div className="mb-7 flex gap-2">{Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-9 w-24 !rounded-full" />)}</div>
      <Skeleton className="mb-8 h-44 w-full" />
      <div className="divide-y divide-line/70">
        {Array.from({ length: 5 }).map((_, i) => (
          <div key={i} className="flex items-center gap-3.5 py-3.5">
            <Skeleton className="size-10 !rounded-[11px]" />
            <div className="flex-1 space-y-2"><Skeleton className="h-4 w-48" /><Skeleton className="h-3 w-64 max-w-full" /></div>
            <Skeleton className="h-5 w-20" />
          </div>
        ))}
      </div>
    </div>
  );
}

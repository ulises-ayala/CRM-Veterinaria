import { Skeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <div aria-busy>
      <Skeleton className="mb-3 h-12 w-56" />
      <Skeleton className="mb-8 h-4 w-96 max-w-full" />
      <Skeleton className="mb-6 h-10 w-80 !rounded-full" />
      <Skeleton className="mb-6 h-11 w-full" />
      <div className="divide-y divide-line/70">
        {Array.from({ length: 8 }).map((_, i) => (
          <div key={i} className="flex items-center gap-3.5 py-3.5">
            <div className="flex-1 space-y-2"><Skeleton className="h-4 w-56" /><Skeleton className="h-3 w-40" /></div>
            <Skeleton className="h-5 w-20" />
          </div>
        ))}
      </div>
    </div>
  );
}

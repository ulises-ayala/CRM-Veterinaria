import { Skeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <div aria-busy>
      <Skeleton className="mb-3 h-3 w-40" />
      <Skeleton className="mb-8 h-14 w-96 max-w-full" />
      <div className="mb-12 grid grid-cols-2 gap-px border-y border-line py-6 sm:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-16 w-24" />)}
      </div>
      <div className="grid gap-12 lg:grid-cols-2">
        {Array.from({ length: 2 }).map((_, c) => (
          <div key={c} className="space-y-4">
            <Skeleton className="h-6 w-44" />
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="flex items-center gap-3"><Skeleton className="size-11 !rounded-xl" /><div className="flex-1 space-y-2"><Skeleton className="h-4 w-40" /><Skeleton className="h-3 w-28" /></div></div>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

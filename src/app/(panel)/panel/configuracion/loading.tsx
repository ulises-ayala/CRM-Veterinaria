import { Skeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <div aria-busy>
      <Skeleton className="mb-3 h-12 w-64" />
      <Skeleton className="mb-8 h-4 w-80 max-w-full" />
      <div className="lg:grid lg:grid-cols-[250px_minmax(0,1fr)] lg:gap-6">
        <div className="mb-6 flex gap-1 rounded-full border border-edge bg-white/45 p-1 lg:glass lg:mb-0 lg:flex-col lg:self-start lg:rounded-card lg:p-2">
          {Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-10 w-28 shrink-0 !rounded-full lg:h-14 lg:w-full lg:!rounded-[16px]" />)}
        </div>
        <div className="grid items-start gap-3 xl:grid-cols-[minmax(0,1fr)_380px]">
          <div className="glass space-y-4 rounded-card p-5 sm:p-6">
            <Skeleton className="h-6 w-48" />
            {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-10 w-full" />)}
          </div>
          <div className="glass rounded-card p-5 sm:p-6"><Skeleton className="mb-4 h-6 w-32" /><Skeleton className="h-56 w-full !rounded-card" /></div>
        </div>
      </div>
    </div>
  );
}

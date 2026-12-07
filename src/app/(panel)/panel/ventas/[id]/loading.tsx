import { Skeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <div aria-busy>
      <Skeleton className="mb-6 h-4 w-20" />
      <Skeleton className="mb-3 h-12 w-56" />
      <Skeleton className="mb-8 h-6 w-32 !rounded-full" />
      <div className="grid items-start gap-3 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="glass rounded-card p-5 sm:p-6"><Skeleton className="mb-5 h-5 w-24" /><Skeleton className="h-52 w-full" /></div>
        <div className="glass rounded-card p-5 sm:p-6"><Skeleton className="mb-5 h-5 w-24" /><Skeleton className="h-24 w-full" /></div>
      </div>
    </div>
  );
}

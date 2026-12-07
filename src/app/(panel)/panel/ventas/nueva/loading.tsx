import { Skeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <div aria-busy>
      <Skeleton className="mb-3 h-12 w-64" />
      <Skeleton className="mb-8 h-4 w-96 max-w-full" />
      <div className="grid items-start gap-3 lg:grid-cols-[minmax(0,1fr)_400px]">
        <div className="glass rounded-card p-5 sm:p-6"><Skeleton className="h-12 w-full" /><Skeleton className="mt-6 h-56 w-full !rounded-[20px]" /></div>
        <div className="space-y-3">
          <div className="glass-accent rounded-card p-5 sm:p-6"><Skeleton className="h-4 w-28" /><Skeleton className="mt-3 h-12 w-48" /></div>
          <div className="glass space-y-5 rounded-card p-5 sm:p-6"><Skeleton className="h-16 w-full" /><Skeleton className="h-40 w-full" /></div>
        </div>
      </div>
    </div>
  );
}

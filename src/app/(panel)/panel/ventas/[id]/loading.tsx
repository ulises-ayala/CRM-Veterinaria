import { Skeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <div aria-busy>
      <Skeleton className="mb-6 h-4 w-20" />
      <Skeleton className="mb-3 h-12 w-56" />
      <Skeleton className="mb-8 h-6 w-32 !rounded-full" />
      <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_320px]"><Skeleton className="h-64 w-full" /><Skeleton className="h-64 w-full" /></div>
    </div>
  );
}

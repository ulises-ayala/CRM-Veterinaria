import { Skeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <div aria-busy>
      <Skeleton className="mb-3 h-12 w-64" />
      <Skeleton className="mb-8 h-4 w-96 max-w-full" />
      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_400px]">
        <div><Skeleton className="h-12 w-full" /><Skeleton className="mt-8 h-56 w-full" /></div>
        <div className="space-y-5"><Skeleton className="h-28 w-full" /><Skeleton className="h-16 w-full" /><Skeleton className="h-40 w-full" /></div>
      </div>
    </div>
  );
}

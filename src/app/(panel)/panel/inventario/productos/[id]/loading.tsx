import { Skeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <div aria-busy>
      <Skeleton className="mb-5 h-4 w-24" />
      <Skeleton className="mb-3 h-12 w-96 max-w-full" />
      <Skeleton className="mb-8 h-4 w-64" />
      <Skeleton className="mb-9 h-24 w-full" />
      {Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="mb-3 h-12 w-full" />)}
    </div>
  );
}

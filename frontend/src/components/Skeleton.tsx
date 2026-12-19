interface SkeletonProps {
  className?: string;
}

export function Skeleton({ className = '' }: SkeletonProps) {
  return (
    <div
      aria-hidden="true"
      className={`animate-pulse rounded-control bg-white/[0.06] ${className}`}
    />
  );
}

export function CustomerCardSkeleton() {
  return (
    <div className="min-h-screen px-4 py-6 sm:py-10">
      <div className="mx-auto w-full max-w-md space-y-4">
        <div className="flex items-center justify-between px-1">
          <div className="flex items-center gap-2.5">
            <Skeleton className="h-9 w-9 rounded-control" />
            <div className="space-y-1.5">
              <Skeleton className="h-3.5 w-32" />
              <Skeleton className="h-2.5 w-24" />
            </div>
          </div>
          <Skeleton className="h-7 w-24 rounded-full" />
        </div>

        <div className="surface-card space-y-4 p-5">
          <div className="flex items-start justify-between">
            <div className="space-y-2">
              <Skeleton className="h-3 w-16" />
              <Skeleton className="h-6 w-40" />
              <Skeleton className="h-4 w-32" />
            </div>
            <Skeleton className="h-8 w-24 rounded-control" />
          </div>
          <Skeleton className="h-2 w-full rounded-full" />
          <div className="grid grid-cols-4 gap-2.5 sm:grid-cols-5">
            {Array.from({ length: 5 }).map((_, idx) => (
              <Skeleton key={idx} className="aspect-square rounded-card" />
            ))}
          </div>
          <Skeleton className="h-11 w-full rounded-control" />
        </div>

        <div className="surface-card space-y-3 p-4">
          <Skeleton className="h-4 w-48" />
          <Skeleton className="h-11 w-full rounded-control" />
        </div>

        <div className="surface-card space-y-3 p-4">
          <Skeleton className="h-4 w-44" />
          <Skeleton className="h-10 w-full rounded-control" />
        </div>
      </div>
    </div>
  );
}

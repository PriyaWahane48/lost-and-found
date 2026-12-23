export function FeedSkeletonGrid({ count = 6 }: { count?: number }) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5" aria-busy="true" aria-label="Loading items">
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className="bg-surface rounded-[24px] overflow-hidden shadow-(--shadow-card)"
        >
          <div className="aspect-[4/3] w-full skeleton-pulse" />
          <div className="p-5 space-y-3">
            <div className="h-5 w-3/4 rounded-lg skeleton-pulse" />
            <div className="h-3.5 w-1/2 rounded-md skeleton-pulse" />
            <div className="pt-2 flex items-center gap-2">
              <div className="h-11 flex-1 rounded-xl skeleton-pulse" />
              <div className="h-11 flex-1 rounded-xl skeleton-pulse" />
              <div className="h-11 w-11 rounded-xl skeleton-pulse" />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

export function AdminSkeletonList({ count = 4 }: { count?: number }) {
  return (
    <div className="space-y-4" aria-busy="true" aria-label="Loading admin records">
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className="bg-surface rounded-[24px] p-5 shadow-(--shadow-card) flex flex-col sm:flex-row gap-4"
        >
          <div className="w-full sm:w-28 h-28 rounded-2xl skeleton-pulse shrink-0" />
          <div className="flex-1 space-y-3 py-1">
            <div className="h-5 w-2/3 rounded-lg skeleton-pulse" />
            <div className="h-3.5 w-1/2 rounded-md skeleton-pulse" />
            <div className="h-3.5 w-1/3 rounded-md skeleton-pulse" />
          </div>
        </div>
      ))}
    </div>
  );
}

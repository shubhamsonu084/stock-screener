/**
 * Skeleton loader components shown while data is fetching.
 * Use animate-pulse (Tailwind) for the shimmer effect.
 */

function SkeletonBlock({ className = '' }) {
  return <div className={`bg-gray-700/40 rounded animate-pulse ${className}`} />;
}

// ─── TechnicalChart skeleton ──────────────────────────────────────────────────

export function ChartSkeleton() {
  return (
    <div className="card space-y-3 p-4">
      {/* Toolbar row */}
      <div className="flex items-center justify-between">
        <SkeletonBlock className="h-4 w-24" />
        <div className="flex gap-2">
          {[...Array(4)].map((_, i) => (
            <SkeletonBlock key={i} className="h-6 w-9 rounded-md" />
          ))}
        </div>
      </div>
      {/* Main chart area */}
      <SkeletonBlock className="h-64 w-full rounded-lg" />
      {/* RSI pane */}
      <SkeletonBlock className="h-16 w-full rounded-lg" />
      {/* MACD pane */}
      <SkeletonBlock className="h-16 w-full rounded-lg" />
    </div>
  );
}

// ─── FundamentalAnalysis skeleton ────────────────────────────────────────────

export function FundamentalSkeleton() {
  return (
    <div className="card space-y-4 p-4">
      {/* Tab row */}
      <div className="flex gap-3 border-b border-gray-700/50 pb-3">
        {[...Array(3)].map((_, i) => (
          <SkeletonBlock key={i} className="h-5 w-24" />
        ))}
      </div>
      {/* Key metrics grid */}
      <div className="grid grid-cols-4 gap-2">
        {[...Array(8)].map((_, i) => (
          <div key={i} className="bg-bg-secondary rounded p-3 space-y-2">
            <SkeletonBlock className="h-2.5 w-16" />
            <SkeletonBlock className="h-5 w-20" />
          </div>
        ))}
      </div>
      {/* Table rows */}
      <div className="space-y-2 pt-1">
        {[...Array(6)].map((_, i) => (
          <div key={i} className="flex justify-between">
            <SkeletonBlock className="h-3 w-32" />
            <SkeletonBlock className="h-3 w-20" />
            <SkeletonBlock className="h-3 w-20" />
            <SkeletonBlock className="h-3 w-20" />
          </div>
        ))}
      </div>
    </div>
  );
}

// ─── AIAnalysis skeleton ──────────────────────────────────────────────────────

export function AISkeleton() {
  return (
    <div className="card space-y-4 p-4">
      <div className="flex items-center justify-between">
        <SkeletonBlock className="h-4 w-36" />
        <SkeletonBlock className="h-7 w-24 rounded-md" />
      </div>
      <div className="flex gap-3">
        {[...Array(3)].map((_, i) => (
          <div key={i} className="flex-1 bg-bg-secondary rounded-lg p-4 space-y-2">
            <SkeletonBlock className="h-2.5 w-16 mx-auto" />
            <SkeletonBlock className="h-7 w-24 mx-auto" />
            <SkeletonBlock className="h-2 w-20 mx-auto" />
          </div>
        ))}
      </div>
      <div className="space-y-2">
        {[80, 65, 75, 55].map((w, i) => (
          <SkeletonBlock key={i} className="h-2.5 rounded" style={{ width: `${w}%` }} />
        ))}
      </div>
    </div>
  );
}

import "./Skeleton.css";

export function SkeletonBlock({ width = "100%", height = 14, radius = 8, className = "" }) {
  return (
    <div
      className={`ita-skeleton ${className}`.trim()}
      style={{ width, height, borderRadius: radius }}
      aria-hidden="true"
    />
  );
}

export function SkeletonKpiGrid({ count = 4 }) {
  return (
    <div className="ita-skeleton-kpi-grid" aria-busy="true" aria-label="Loading metrics">
      {Array.from({ length: count }).map((_, idx) => (
        <div key={idx} className="ita-skeleton-kpi-card">
          <SkeletonBlock width="42%" height={11} />
          <SkeletonBlock width="58%" height={24} />
          <SkeletonBlock width="70%" height={10} />
        </div>
      ))}
    </div>
  );
}

export function SkeletonTable({ rows = 6, columns = 6 }) {
  return (
    <div className="ita-skeleton-table" aria-busy="true" aria-label="Loading table rows">
      <div
        className="ita-skeleton-row"
        style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}
      >
        {Array.from({ length: columns }).map((_, c) => (
          <SkeletonBlock key={c} width="72%" height={12} />
        ))}
      </div>
      {Array.from({ length: rows }).map((_, r) => (
        <div
          key={r}
          className="ita-skeleton-row"
          style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}
        >
          {Array.from({ length: columns }).map((_, c) => (
            <SkeletonBlock
              key={c}
              width={c === 0 ? "82%" : c === columns - 1 ? "64%" : "90%"}
              height={14}
            />
          ))}
        </div>
      ))}
    </div>
  );
}

export function SkeletonChartCard({ height = 220 }) {
  return (
    <div className="ita-skeleton-chart" aria-busy="true" aria-label="Loading chart">
      <SkeletonBlock width="45%" height={16} />
      <SkeletonBlock width="100%" height={height} radius={12} />
    </div>
  );
}

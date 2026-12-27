import { CircleMarker, Tooltip } from "react-leaflet";
import BoundedMap from "../../../../component/map/BoundedMap";
import {
  ETHIOPIA_BOUNDS,
  ADDIS_ABABA_BOUNDS,
} from "../../../../constants/mapBounds";
import { METRICS, getMetricTotal, getShare } from "./metrics";
import { formatCompactNumber } from "@/utils/formatCompactNumber";
import "./GeoDistributionMap.css";

const MIN_RADIUS = 7;
const MAX_RADIUS = 34;
const ADDIS_ABABA_NAME = "Addis Ababa";

// Share below which a place is treated as "low / none", regardless of rank.
const LOW_SHARE_THRESHOLD = 0.05;

const TIER_COLORS = {
  top: "#f59e0b",
  medium: "#3267f8",
  low: "#9ca3af",
};

const LEGEND_ITEMS = [
  { tier: "top", label: "Top" },
  { tier: "medium", label: "Medium" },
  { tier: "low", label: "Low / none" },
];

function getRadius(share) {
  return MIN_RADIUS + (MAX_RADIUS - MIN_RADIUS) * Math.sqrt(share);
}

function getTier(place, topName, share) {
  if (place.name === topName) return "top";
  if (share < LOW_SHARE_THRESHOLD) return "low";
  return "medium";
}

export default function GeoDistributionMap({
  level,
  metric,
  results,
  totalCustomers,
  onPlaceClick,
  hideRevenue = false,
}) {
  const bounds = level === "subcity" ? ADDIS_ABABA_BOUNDS : ETHIOPIA_BOUNDS;
  const { field, label } = METRICS[metric];
  const total = getMetricTotal(results, metric, totalCustomers);

  const plottable = results.filter(
    (place) => place.latitude != null && place.longitude != null,
  );
  const topName = [...plottable].sort(
    (a, b) => (b[field] || 0) - (a[field] || 0),
  )[0]?.name;

  return (
    <div className="geo-distribution-map">
      <div className="geo-distribution-map__map-wrap">
        <BoundedMap bounds={bounds}>
          {plottable.map((place) => {
            const isClickable =
              level === "region" && place.name === ADDIS_ABABA_NAME;
            const share = getShare(place[field], total);
            const tier = getTier(place, topName, share);
            const color = TIER_COLORS[tier];

            return (
              <CircleMarker
                key={place.name}
                center={[place.latitude, place.longitude]}
                radius={getRadius(share)}
                pathOptions={{
                  color,
                  fillColor: color,
                  fillOpacity: 0.55,
                  weight: 1.5,
                  className: isClickable
                    ? "geo-distribution-map__marker--clickable"
                    : undefined,
                }}
                eventHandlers={
                  isClickable ? { click: () => onPlaceClick(place) } : undefined
                }
              >
                <Tooltip direction="top" offset={[0, -6]}>
                  <div className="geo-distribution-map__tooltip">
                    <strong>{place.name}</strong>
                    <span>
                      Customers: {formatCompactNumber(place.customer_count)}
                    </span>
                    <span>Jobs: {formatCompactNumber(place.job_count)}</span>
                    {!hideRevenue && (
                      <span>
                        Revenue: {place.currency || "ETB"}{" "}
                        {formatCompactNumber(place.revenue_total)}
                      </span>
                    )}
                    <span>
                      {(share * 100).toFixed(1)}% of total {label.toLowerCase()}
                    </span>
                  </div>
                </Tooltip>
              </CircleMarker>
            );
          })}
        </BoundedMap>
      </div>

      <div className="geo-distribution-map__legend">
        {LEGEND_ITEMS.map((item) => (
          <span key={item.tier} className="geo-distribution-map__legend-item">
            <span
              className="geo-distribution-map__legend-dot"
              style={{ backgroundColor: TIER_COLORS[item.tier] }}
            />
            {item.label}
          </span>
        ))}
      </div>
    </div>
  );
}

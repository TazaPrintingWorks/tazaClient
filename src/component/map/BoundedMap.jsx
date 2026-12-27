import { useEffect } from "react";
import { MapContainer, TileLayer, useMap } from "react-leaflet";
import "./BoundedMap.css";

// Team Note: Use the public OpenStreetMap tile endpoint here so the report map
// works without a Carto API key. The attribution below is required by OSM.
const DEFAULT_TILE_URL = "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png";
const DEFAULT_ATTRIBUTION =
  '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';

function FitBoundsController({ bounds }) {
  const map = useMap();

  useEffect(() => {
    if (!bounds) return;

    map.fitBounds(bounds, { padding: [20, 20] });
    map.setMinZoom(map.getBoundsZoom(bounds, false));
    map.setMaxBounds(bounds);
  }, [map, bounds]);

  return null;
}

export default function BoundedMap({
  bounds,
  children,
  tileUrl = DEFAULT_TILE_URL,
  attribution = DEFAULT_ATTRIBUTION,
  className = "",
}) {
  return (
    <div className={`bounded-map ${className}`.trim()}>
      <MapContainer
        bounds={bounds}
        maxZoom={18}
        maxBoundsViscosity={1.0}
        className="bounded-map__container"
      >
        <TileLayer url={tileUrl} attribution={attribution}  />
        <FitBoundsController bounds={bounds} />
        {children}
      </MapContainer>
    </div>
  );
}

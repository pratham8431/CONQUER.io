import type { Feature, Polygon } from 'geojson';

/**
 * Generate a GeoJSON Polygon approximating a circle on the Earth's surface.
 *
 * @param lat      Center latitude in degrees
 * @param lng      Center longitude in degrees
 * @param radiusM  Radius in meters (e.g. GPS accuracy)
 * @param steps    Number of polygon vertices (higher = smoother, default 48)
 */
export function geoCircle(
  lat: number,
  lng: number,
  radiusM: number,
  steps = 48,
): Feature<Polygon> {
  const earthRadius = 6371000; // meters
  // Angular radius in radians
  const angularR = radiusM / earthRadius;
  const latRad = (lat * Math.PI) / 180;

  const coords: [number, number][] = [];

  for (let i = 0; i <= steps; i++) {
    // Angle going clockwise from north (0 = N, π/2 = E, π = S, 3π/2 = W)
    const angle = (i / steps) * 2 * Math.PI;

    // Delta lat/lng in degrees
    const dLat = (angularR * Math.cos(angle) * 180) / Math.PI;
    // Account for longitude compression at the given latitude
    const dLng =
      (angularR * Math.sin(angle) * 180) / Math.PI / Math.cos(latRad);

    coords.push([lng + dLng, lat + dLat]);
  }

  return {
    type: 'Feature',
    geometry: { type: 'Polygon', coordinates: [coords] },
    properties: {},
  };
}

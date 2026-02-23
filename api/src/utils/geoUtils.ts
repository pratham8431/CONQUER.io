const EARTH_RADIUS_M = 6371000;

/**
 * Haversine distance between two lat/lng points in meters.
 */
export function haversine(
  lat1: number, lng1: number,
  lat2: number, lng2: number
): number {
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.sqrt(a));
}

function toRad(deg: number): number {
  return (deg * Math.PI) / 180;
}

/**
 * Speed in km/h between two points given distance in meters and time in seconds.
 */
export function speedKmh(distanceM: number, timeSec: number): number {
  if (timeSec <= 0) return 0;
  return (distanceM / timeSec) * 3.6;
}

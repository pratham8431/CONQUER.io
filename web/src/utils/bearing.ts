/**
 * Compute the geographic bearing (0–360°, clockwise from north) from point A to point B.
 * Uses the forward-azimuth formula on a spherical Earth.
 */
export function computeBearing(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number,
): number {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLng = toRad(lng2 - lng1);
  const φ1 = toRad(lat1);
  const φ2 = toRad(lat2);

  const y = Math.sin(dLng) * Math.cos(φ2);
  const x =
    Math.cos(φ1) * Math.sin(φ2) -
    Math.sin(φ1) * Math.cos(φ2) * Math.cos(dLng);

  // atan2 returns (-180, 180]; normalize to [0, 360)
  return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
}

/**
 * Interpolate between two bearings along the shortest angular path.
 * Avoids the wrap-around artifact when crossing 0°/360°.
 * e.g. lerp(350, 10, 0.5) → 0 (through north, not through south)
 */
export function lerpBearing(a: number, b: number, t: number): number {
  // Shortest delta: maps to (-180, 180]
  const diff = ((b - a + 540) % 360) - 180;
  return (a + diff * t + 360) % 360;
}

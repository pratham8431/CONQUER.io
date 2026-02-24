import {
  LOOP_CLOSE_RADIUS_M,
  MAX_SPEED_KMH,
  MIN_RUN_POINTS,
  TELEPORT_THRESHOLD_M,
  TELEPORT_THRESHOLD_S,
} from '@conquer/shared';
import { haversine, speedKmh } from './geoUtils.js';

export interface RawPoint {
  lat: number;
  lng: number;
  accuracy: number;
  recorded_at: Date | string;
}

export type ValidationResult =
  | {
      valid: true;
      distance: number;
      avgSpeed: number;
      maxSpeed: number;
      antiCheatScore: number;
    }
  | {
      valid: false;
      reason: string;
    };

export function validateRun(points: RawPoint[]): ValidationResult {
  if (points.length < MIN_RUN_POINTS) {
    return { valid: false, reason: 'insufficient_points' };
  }

  const first = points[0];
  const last = points[points.length - 1];

  const closureDistance = haversine(first.lat, first.lng, last.lat, last.lng);
  if (closureDistance > LOOP_CLOSE_RADIUS_M) {
    return { valid: false, reason: 'loop_not_closed' };
  }

  let maxSpeed = 0;
  let totalDistance = 0;
  let suspiciousSegments = 0;
  let totalTimeSec = 0;

  for (let i = 1; i < points.length; i++) {
    const prev = points[i - 1];
    const curr = points[i];

    const segDist = haversine(prev.lat, prev.lng, curr.lat, curr.lng);
    const segTimeSec =
      (new Date(curr.recorded_at).getTime() - new Date(prev.recorded_at).getTime()) / 1000;

    if (segTimeSec <= 0) continue;

    // Teleportation: large jump in very short time
    if (segDist > TELEPORT_THRESHOLD_M && segTimeSec < TELEPORT_THRESHOLD_S) {
      return { valid: false, reason: 'teleportation_detected' };
    }

    const seg_kmh = speedKmh(segDist, segTimeSec);
    if (seg_kmh > MAX_SPEED_KMH) {
      return { valid: false, reason: 'speed_exceeded' };
    }

    maxSpeed = Math.max(maxSpeed, seg_kmh);
    totalDistance += segDist;
    totalTimeSec += segTimeSec;

    // Suspiciously uniform consecutive segments hint at interpolated spoofing
    if (i > 1) {
      const prevDist = haversine(
        points[i - 2].lat, points[i - 2].lng,
        points[i - 1].lat, points[i - 1].lng
      );
      if (Math.abs(segDist - prevDist) < 0.05) suspiciousSegments++;
    }
  }

  const avgSpeed = speedKmh(totalDistance, totalTimeSec);
  const antiCheatScore = 1 - suspiciousSegments / Math.max(points.length - 2, 1);

  return { valid: true, distance: totalDistance, avgSpeed, maxSpeed, antiCheatScore };
}

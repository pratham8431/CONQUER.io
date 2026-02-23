'use client';

import { useMemo } from 'react';
import { haversine } from '@/lib/geo';
import { LOOP_CLOSE_RADIUS_M, MIN_RUN_POINTS } from '@conquer/shared';

interface LoopDetection {
  isLoopClosed: boolean;
  distanceToCloseM: number;
}

export function useLoopDetection(points: [number, number][]): LoopDetection {
  return useMemo(() => {
    if (points.length < MIN_RUN_POINTS) {
      return { isLoopClosed: false, distanceToCloseM: Infinity };
    }

    const [firstLng, firstLat] = points[0];
    const [lastLng, lastLat] = points[points.length - 1];
    const distanceToCloseM = haversine(firstLat, firstLng, lastLat, lastLng);

    return {
      isLoopClosed: distanceToCloseM <= LOOP_CLOSE_RADIUS_M,
      distanceToCloseM,
    };
  }, [points]);
}

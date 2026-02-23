'use client';

import { useCallback, useRef } from 'react';
import type mapboxgl from 'mapbox-gl';
import { territoriesApi } from '@/lib/api';
import { useMapStore } from '@/store/useMapStore';
import { MAP_DEBOUNCE_MS } from '@conquer/shared';

function bboxContains(
  outer: [number, number, number, number],
  inner: [number, number, number, number]
): boolean {
  return (
    outer[0] <= inner[0] &&
    outer[1] <= inner[1] &&
    outer[2] >= inner[2] &&
    outer[3] >= inner[3]
  );
}

export function useTerritoriesInView() {
  const { setTerritories, setLastFetchedBbox, lastFetchedBbox } = useMapStore();
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const fetchForMap = useCallback(
    (map: mapboxgl.Map) => {
      if (timerRef.current) clearTimeout(timerRef.current);

      timerRef.current = setTimeout(async () => {
        const bounds = map.getBounds();
        if (!bounds) return;

        const bbox: [number, number, number, number] = [
          bounds.getWest(),
          bounds.getSouth(),
          bounds.getEast(),
          bounds.getNorth(),
        ];

        // Skip if current bbox is already fully covered by last fetch
        if (lastFetchedBbox && bboxContains(lastFetchedBbox, bbox)) return;

        try {
          const fc = await territoriesApi.getByBbox(...bbox);
          setTerritories(fc);
          setLastFetchedBbox(bbox);
        } catch {
          // Non-fatal: map just won't update
        }
      }, MAP_DEBOUNCE_MS);
    },
    [setTerritories, setLastFetchedBbox, lastFetchedBbox]
  );

  return { fetchForMap };
}

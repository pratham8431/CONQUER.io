'use client';

import { create } from 'zustand';
import type { GeoJSONFeatureCollection } from '@conquer/shared';

interface MapState {
  territories: GeoJSONFeatureCollection | null;
  lastFetchedBbox: [number, number, number, number] | null; // [west, south, east, north]
  setTerritories: (fc: GeoJSONFeatureCollection) => void;
  setLastFetchedBbox: (bbox: [number, number, number, number]) => void;
}

export const useMapStore = create<MapState>((set) => ({
  territories: null,
  lastFetchedBbox: null,
  setTerritories: (fc) => set({ territories: fc }),
  setLastFetchedBbox: (bbox) => set({ lastFetchedBbox: bbox }),
}));

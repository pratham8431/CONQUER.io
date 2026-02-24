'use client';

import { useEffect } from 'react';
import type mapboxgl from 'mapbox-gl';
import type { FeatureCollection } from 'geojson';
import { useMapStore } from '@/store/useMapStore';
import { useTerritoriesInView } from '@/hooks/useTerritoriesInView';

const SOURCE_ID = 'territories-source';
const FILL_LAYER_ID = 'territories-fill';
const LINE_LAYER_ID = 'territories-line';

interface TerritoryLayerProps {
  map: mapboxgl.Map;
}

export function TerritoryLayer({ map }: TerritoryLayerProps) {
  const territories = useMapStore((s) => s.territories);
  const { fetchForMap } = useTerritoriesInView();

  // Initialize source + layers once
  useEffect(() => {
    const emptyFC: FeatureCollection = { type: 'FeatureCollection', features: [] };

    map.addSource(SOURCE_ID, { type: 'geojson', data: emptyFC });

    map.addLayer({
      id: FILL_LAYER_ID,
      type: 'fill',
      source: SOURCE_ID,
      paint: {
        'fill-color': ['get', 'color'],
        'fill-opacity': 0.35,
      },
    });

    map.addLayer({
      id: LINE_LAYER_ID,
      type: 'line',
      source: SOURCE_ID,
      paint: {
        'line-color': ['get', 'color'],
        'line-width': 1.5,
        'line-opacity': 0.8,
      },
    });

    const onMoveEnd = () => fetchForMap(map);
    map.on('moveend', onMoveEnd);
    fetchForMap(map);

    return () => {
      map.off('moveend', onMoveEnd);
      // Guard against map already being destroyed
      try {
        if (map.getLayer(FILL_LAYER_ID)) map.removeLayer(FILL_LAYER_ID);
        if (map.getLayer(LINE_LAYER_ID)) map.removeLayer(LINE_LAYER_ID);
        if (map.getSource(SOURCE_ID)) map.removeSource(SOURCE_ID);
      } catch {
        // Map was already removed
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map]);

  // Update source data when territories change
  useEffect(() => {
    if (!territories) return;
    try {
      const source = map.getSource(SOURCE_ID) as mapboxgl.GeoJSONSource | undefined;
      source?.setData(territories as FeatureCollection);
    } catch {
      // Map not ready
    }
  }, [map, territories]);

  return null;
}

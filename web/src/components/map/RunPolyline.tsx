'use client';

import { useEffect } from 'react';
import type mapboxgl from 'mapbox-gl';

const SOURCE_ID = 'run-polyline-source';
const LAYER_ID = 'run-polyline-layer';

interface RunPolylineProps {
  map: mapboxgl.Map;
  points: [number, number][]; // [lng, lat]
  color?: string;
}

export function RunPolyline({ map, points, color = '#FFFFFF' }: RunPolylineProps) {
  // Init source + layer
  useEffect(() => {
    map.addSource(SOURCE_ID, {
      type: 'geojson',
      data: { type: 'Feature', geometry: { type: 'LineString', coordinates: [] }, properties: {} },
    });

    map.addLayer({
      id: LAYER_ID,
      type: 'line',
      source: SOURCE_ID,
      layout: { 'line-join': 'round', 'line-cap': 'round' },
      paint: { 'line-color': color, 'line-width': 3, 'line-opacity': 0.9 },
    });

    return () => {
      try {
        if (map.getLayer(LAYER_ID)) map.removeLayer(LAYER_ID);
        if (map.getSource(SOURCE_ID)) map.removeSource(SOURCE_ID);
      } catch {
        // Map already removed
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map]);

  // Update polyline coordinates
  useEffect(() => {
    const source = map.getSource(SOURCE_ID) as mapboxgl.GeoJSONSource | undefined;
    source?.setData({
      type: 'Feature',
      geometry: { type: 'LineString', coordinates: points },
      properties: {},
    });
  }, [map, points]);

  return null;
}

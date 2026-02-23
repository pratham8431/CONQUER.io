'use client';

import { useEffect, useRef } from 'react';
import mapboxgl from 'mapbox-gl';
import type { GPSPosition } from '@/hooks/useGPS';

interface UserDotProps {
  map: mapboxgl.Map;
  position: GPSPosition | null;
}

export function UserDot({ map, position }: UserDotProps) {
  const markerRef = useRef<mapboxgl.Marker | null>(null);

  useEffect(() => {
    const el = document.createElement('div');
    el.className = 'user-dot';
    el.style.cssText = `
      width: 16px; height: 16px; border-radius: 50%;
      background: #FFFFFF; border: 3px solid #FF4500;
      box-shadow: 0 0 8px rgba(255,69,0,0.8);
    `;

    markerRef.current = new mapboxgl.Marker({ element: el }).setLngLat([0, 0]).addTo(map);

    return () => {
      markerRef.current?.remove();
    };
  }, [map]);

  useEffect(() => {
    if (!position || !markerRef.current) return;
    markerRef.current.setLngLat([position.lng, position.lat]);
    // Pan map to follow user if they're near the edge
    map.panTo([position.lng, position.lat], { animate: true, duration: 500 });
  }, [map, position]);

  return null;
}

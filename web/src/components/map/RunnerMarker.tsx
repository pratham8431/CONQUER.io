'use client';

import { useEffect } from 'react';
import type mapboxgl from 'mapbox-gl';
import { useUserMarker } from '@/hooks/useUserMarker';
import type { GPSPosition } from '@/hooks/useGPS';

interface RunnerMarkerProps {
  map: mapboxgl.Map;
  position: GPSPosition | null;
  /** Hex color for the marker and accuracy ring (should match user territory color). */
  color?: string;
  /** Enables the pulsing animation ring — set true while a run is active. */
  isRecording?: boolean;
}

/**
 * RunnerMarker
 *
 * Drop-in replacement for the static UserDot. Renders:
 *  - An animated SVG runner icon that rotates to face the direction of travel
 *  - A semi-transparent accuracy circle around the user's position
 *  - An optional pulsing ring when a run is active
 *
 * All animation is handled by useUserMarker via requestAnimationFrame;
 * this component never triggers React re-renders during animation.
 */
export function RunnerMarker({
  map,
  position,
  color,
  isRecording = false,
}: RunnerMarkerProps) {
  const { updateUserPosition } = useUserMarker(map, { color, isRecording });

  useEffect(() => {
    if (!position) return;
    updateUserPosition({
      lat: position.lat,
      lng: position.lng,
      accuracy: position.accuracy,
      heading: position.heading,
    });
  }, [position, updateUserPosition]);

  // This component owns no DOM — everything lives inside the Mapbox canvas
  return null;
}

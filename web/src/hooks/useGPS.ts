'use client';

import { useEffect, useRef, useState, useCallback } from 'react';
import { MAX_GPS_ACCURACY_M } from '@conquer/shared';

export interface GPSPosition {
  lat: number;
  lng: number;
  accuracy: number;
  timestamp: number;
  /** Device heading in degrees (0–360, clockwise from north). null when unavailable or stationary. */
  heading: number | null;
}

interface UseGPSOptions {
  onPosition?: (pos: GPSPosition) => void;
  enabled?: boolean;
}

export function useGPS({ onPosition, enabled = true }: UseGPSOptions = {}) {
  const [position, setPosition] = useState<GPSPosition | null>(null);
  const [error, setError] = useState<string | null>(null);
  const watchId = useRef<number | null>(null);
  const onPositionRef = useRef(onPosition);
  onPositionRef.current = onPosition;

  const start = useCallback(() => {
    if (!navigator.geolocation) {
      setError('Geolocation not supported');
      return;
    }

    watchId.current = navigator.geolocation.watchPosition(
      (pos) => {
        const gpsPos: GPSPosition = {
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          accuracy: pos.coords.accuracy,
          heading: pos.coords.heading,
          timestamp: pos.timestamp,
        };

        setPosition(gpsPos);
        onPositionRef.current?.(gpsPos);
      },
      (err) => setError(err.message),
      {
        enableHighAccuracy: true,
        maximumAge: 2000,
        timeout: 10000,
      }
    );
  }, []);

  const stop = useCallback(() => {
    if (watchId.current !== null) {
      navigator.geolocation.clearWatch(watchId.current);
      watchId.current = null;
    }
  }, []);

  useEffect(() => {
    if (enabled) start();
    return stop;
  }, [enabled, start, stop]);

  return { position, error, start, stop };
}

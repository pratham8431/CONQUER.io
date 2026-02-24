'use client';

import { useEffect, useRef, useCallback } from 'react';
import mapboxgl from 'mapbox-gl';
import type { GeoJSONSource } from 'mapbox-gl';
import type { FeatureCollection } from 'geojson';
import { computeBearing, lerpBearing } from '@/utils/bearing';
import { geoCircle } from '@/utils/geoCircle';

// ─── Layer / source IDs ───────────────────────────────────────────────────────

const USER_SOURCE = 'user-position-source';
const USER_LAYER = 'user-position-layer';
const RUNNER_ICON = 'user-runner-icon';

const ACCURACY_SOURCE = 'user-accuracy-source';
const ACCURACY_FILL = 'user-accuracy-fill';
const ACCURACY_LINE = 'user-accuracy-line';

/** Interpolation duration in ms. */
const INTERP_MS = 300;
/** Skip bearing update from delta if movement < this (reduces stationary noise). */
const MIN_BEARING_DIST_M = 1.5;

// ─── Types ────────────────────────────────────────────────────────────────────

export interface UserPosition {
  lat: number;
  lng: number;
  accuracy: number;
  /** Device heading 0–360° CW from north, or null when unavailable. */
  heading?: number | null;
}

export interface UseUserMarkerOptions {
  /** Marker color (hex). Defaults to #FF4500. */
  color?: string;
  /** When true the pulsing ring is shown. */
  isRecording?: boolean;
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - t, 3);
}

function haversineM(
  a: { lat: number; lng: number },
  b: { lat: number; lng: number },
): number {
  const R = 6371000;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const s =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((a.lat * Math.PI) / 180) *
      Math.cos((b.lat * Math.PI) / 180) *
      Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(s), Math.sqrt(1 - s));
}

/**
 * Rasterise the runner icon to a Uint8ClampedArray so Mapbox can load it
 * via map.addImage(). Drawing on a Canvas 2D avoids inline-SVG filter bugs.
 *
 * The icon is an upward-pointing arrow inside a filled circle.
 * The whole symbol layer rotates, so "up" always means "forward".
 */
function buildIconImageData(
  color: string,
  size = 64,
): { width: number; height: number; data: Uint8ClampedArray } {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const cx = size / 2;
  const cy = size / 2;
  const r = size * 0.4; // circle radius

  // Drop shadow
  ctx.shadowColor = 'rgba(0,0,0,0.5)';
  ctx.shadowBlur = size * 0.12;
  ctx.shadowOffsetY = size * 0.04;

  // Filled background circle
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, 2 * Math.PI);
  ctx.fillStyle = color;
  ctx.fill();

  // Clear shadow before drawing decorations
  ctx.shadowColor = 'transparent';
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;

  // White border ring
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, 2 * Math.PI);
  ctx.strokeStyle = 'rgba(255,255,255,0.75)';
  ctx.lineWidth = size * 0.05;
  ctx.stroke();

  // Direction arrow pointing UP (the whole symbol rotates to match bearing)
  const tipY = cy - r * 0.72;
  const wingY = cy - r * 0.08;
  const shaftW = r * 0.24;
  const wingW = r * 0.46;
  const tailY = cy + r * 0.62;

  ctx.fillStyle = 'white';
  ctx.beginPath();
  ctx.moveTo(cx, tipY);
  ctx.lineTo(cx - wingW, wingY);
  ctx.lineTo(cx - shaftW, wingY);
  ctx.lineTo(cx - shaftW, tailY);
  ctx.lineTo(cx + shaftW, tailY);
  ctx.lineTo(cx + shaftW, wingY);
  ctx.lineTo(cx + wingW, wingY);
  ctx.closePath();
  ctx.fill();

  return {
    width: size,
    height: size,
    data: ctx.getImageData(0, 0, size, size).data,
  };
}

// Empty FeatureCollection used to initialise sources before GPS fires
const EMPTY_FC: FeatureCollection = { type: 'FeatureCollection', features: [] };

// ─── Hook ─────────────────────────────────────────────────────────────────────

/**
 * useUserMarker
 *
 * Renders the user's position entirely on the Mapbox GL canvas:
 *  - Canvas-rasterised runner icon via a Symbol layer (no DOM marker = no
 *    display/visibility edge-cases).  Rotates to match movement bearing.
 *  - Smooth RAF-based position interpolation (no React re-renders).
 *  - Semi-transparent accuracy ring via Fill + Line layers.
 *
 * @param map      Mapbox map instance
 * @param options  color, isRecording
 */
export function useUserMarker(
  map: mapboxgl.Map | null,
  { color = '#FF4500', isRecording = false }: UseUserMarkerOptions = {},
) {
  // Interpolation state (all refs — zero re-renders during animation)
  const fromRef = useRef<{ lat: number; lng: number; bearing: number } | null>(null);
  const toRef = useRef<{
    lat: number;
    lng: number;
    bearing: number;
    accuracy: number;
  } | null>(null);
  const startTimeRef = useRef<number>(0);
  const rafRef = useRef<number>(0);
  const prevPosRef = useRef<{ lat: number; lng: number } | null>(null);

  // "Latest ref" pattern: re-assigned every render so RAF always calls the
  // freshest version and reads current ref values without stale closures.
  const animateRef = useRef<() => void>(() => {});
  animateRef.current = () => {
    const from = fromRef.current;
    const to = toRef.current;
    if (!map || !from || !to) return;

    const elapsed = performance.now() - startTimeRef.current;
    const t = Math.min(elapsed / INTERP_MS, 1);
    const e = easeOutCubic(t);

    const lat = from.lat + (to.lat - from.lat) * e;
    const lng = from.lng + (to.lng - from.lng) * e;
    const bearing = lerpBearing(from.bearing, to.bearing, e);

    // Update the GL source directly — no React state, no re-renders
    try {
      (map.getSource(USER_SOURCE) as GeoJSONSource | undefined)?.setData({
        type: 'FeatureCollection',
        features: [
          {
            type: 'Feature',
            geometry: { type: 'Point', coordinates: [lng, lat] },
            properties: { bearing },
          },
        ],
      });
    } catch {
      /* map may have been removed */
    }

    if (t < 1) {
      rafRef.current = requestAnimationFrame(() => animateRef.current());
    } else {
      // Animation complete — advance fromRef so the next animation starts
      // from the correct current position, not the stale start point.
      if (fromRef.current) {
        fromRef.current.lat = to.lat;
        fromRef.current.lng = to.lng;
        fromRef.current.bearing = to.bearing;
      }
    }
  };

  // ── Pulse ring DOM marker (optional, CSS-animated) ────────────────────────
  const pulseMarkerRef = useRef<mapboxgl.Marker | null>(null);
  const pulseElRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!pulseElRef.current) return;
    pulseElRef.current.classList.toggle('is-recording', isRecording);
  }, [isRecording]);

  // ── Initialise layers + pulse DOM marker (once per map) ──────────────────
  useEffect(() => {
    if (!map) return;

    // ── 1. Accuracy ring (Fill + Line) — added FIRST so icon renders on top ──
    map.addSource(ACCURACY_SOURCE, {
      type: 'geojson',
      data: geoCircle(0, 0, 10),
    });

    map.addLayer({
      id: ACCURACY_FILL,
      type: 'fill',
      source: ACCURACY_SOURCE,
      paint: { 'fill-color': '#4A90E2', 'fill-opacity': 0.12 },
    });

    map.addLayer({
      id: ACCURACY_LINE,
      type: 'line',
      source: ACCURACY_SOURCE,
      paint: {
        'line-color': '#4A90E2',
        'line-width': 1.5,
        'line-opacity': 0.6,
        'line-dasharray': [2, 3],
      },
    });

    // ── 2. Runner icon — added LAST so it renders on top of the accuracy ring ─
    const iconData = buildIconImageData(color);
    map.addImage(RUNNER_ICON, iconData, { pixelRatio: 2 });

    map.addSource(USER_SOURCE, { type: 'geojson', data: EMPTY_FC });

    map.addLayer({
      id: USER_LAYER,
      type: 'symbol',
      source: USER_SOURCE,
      // Render at every zoom level — never hide due to collision or zoom range
      minzoom: 0,
      maxzoom: 24,
      layout: {
        'icon-image': RUNNER_ICON,
        // 64 px canvas at pixelRatio 2 → 32 CSS-px icon at icon-size 1
        'icon-size': 1,
        'icon-rotate': ['get', 'bearing'],
        // Geographic bearing: rotation relative to map-north
        'icon-rotation-alignment': 'map',
        // Always face the screen (no perspective distortion when map tilts)
        'icon-pitch-alignment': 'viewport',
        'icon-allow-overlap': true,
        'icon-ignore-placement': true,
      },
    });

    // ── 3. Pulse ring DOM marker ─────────────────────────────────────────────
    const pulseEl = document.createElement('div');
    pulseEl.className = 'user-runner-pulse';
    pulseEl.style.cssText =
      'position:relative;width:60px;height:60px;pointer-events:none;';
    if (isRecording) pulseEl.classList.add('is-recording');
    pulseElRef.current = pulseEl;

    const pulseMarker = new mapboxgl.Marker({ element: pulseEl, anchor: 'center' })
      .setLngLat([0, 0])
      .addTo(map);
    pulseMarkerRef.current = pulseMarker;

    return () => {
      cancelAnimationFrame(rafRef.current);
      pulseMarker.remove();
      try {
        if (map.getLayer(USER_LAYER)) map.removeLayer(USER_LAYER);
        if (map.getSource(USER_SOURCE)) map.removeSource(USER_SOURCE);
        if (map.hasImage(RUNNER_ICON)) map.removeImage(RUNNER_ICON);
        if (map.getLayer(ACCURACY_LINE)) map.removeLayer(ACCURACY_LINE);
        if (map.getLayer(ACCURACY_FILL)) map.removeLayer(ACCURACY_FILL);
        if (map.getSource(ACCURACY_SOURCE)) map.removeSource(ACCURACY_SOURCE);
      } catch {
        /* map already removed */
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map]);

  // ── Public API ────────────────────────────────────────────────────────────
  const updateUserPosition = useCallback(
    (pos: UserPosition) => {
      if (!map) return;

      // 1. Compute bearing ──────────────────────────────────────────────────
      let bearing = fromRef.current?.bearing ?? 0;

      const hasDeviceHeading =
        pos.heading != null && pos.heading >= 0 && pos.heading <= 360;

      if (hasDeviceHeading) {
        bearing = pos.heading!;
      } else if (prevPosRef.current) {
        const dist = haversineM(prevPosRef.current, pos);
        if (dist >= MIN_BEARING_DIST_M) {
          bearing = computeBearing(
            prevPosRef.current.lat,
            prevPosRef.current.lng,
            pos.lat,
            pos.lng,
          );
        }
      }

      prevPosRef.current = { lat: pos.lat, lng: pos.lng };

      // 2. Set up interpolation ─────────────────────────────────────────────
      // Capture once so TS can narrow to non-null in the else branch
      const prevFrom = fromRef.current;
      const isFirst = prevFrom === null;

      if (isFirst) {
        fromRef.current = { lat: pos.lat, lng: pos.lng, bearing };
        // Snap symbol layer to first position immediately
        try {
          (map.getSource(USER_SOURCE) as GeoJSONSource | undefined)?.setData({
            type: 'FeatureCollection',
            features: [
              {
                type: 'Feature',
                geometry: { type: 'Point', coordinates: [pos.lng, pos.lat] },
                properties: { bearing },
              },
            ],
          });
        } catch { /* not ready */ }
      } else {
        // prevFrom is non-null here — keep current rendered position as start
        fromRef.current = {
          lat: prevFrom.lat,
          lng: prevFrom.lng,
          bearing: prevFrom.bearing,
        };
      }

      toRef.current = { lat: pos.lat, lng: pos.lng, bearing, accuracy: pos.accuracy };
      startTimeRef.current = performance.now();

      // 3. Update accuracy ring ─────────────────────────────────────────────
      try {
        (map.getSource(ACCURACY_SOURCE) as GeoJSONSource | undefined)?.setData(
          geoCircle(pos.lat, pos.lng, Math.max(pos.accuracy, 5)),
        );
      } catch { /* not ready */ }

      // 4. Move pulse ring DOM marker ────────────────────────────────────────
      pulseMarkerRef.current?.setLngLat([pos.lng, pos.lat]);

      // 5. Kick off interpolation loop ───────────────────────────────────────
      cancelAnimationFrame(rafRef.current);
      if (!isFirst) {
        rafRef.current = requestAnimationFrame(() => animateRef.current());
      }
    },
    [map],
  );

  return { updateUserPosition };
}

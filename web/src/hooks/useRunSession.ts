'use client';

import { useCallback, useRef } from 'react';
import { useRunStore } from '@/store/useRunStore';
import { useAuthStore } from '@/store/useAuthStore';
import { runsApi } from '@/lib/api';
import { useGPS } from './useGPS';
import { useLoopDetection } from './useLoopDetection';
import { GPS_BATCH_INTERVAL_MS, MAX_GPS_ACCURACY_M } from '@conquer/shared';
import type { RunPoint } from '@conquer/shared';

export function useRunSession() {
  const { token } = useAuthStore();
  const { runId, status, points, startRun, addPoint, setLoopCloseable, endRun, reset } =
    useRunStore();

  const pendingPointsRef = useRef<RunPoint[]>([]);
  const batchTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const { isLoopClosed } = useLoopDetection(points);

  // Flush buffered GPS points to API
  const flushPoints = useCallback(async () => {
    if (!token || !runId || pendingPointsRef.current.length === 0) return;
    const batch = pendingPointsRef.current.splice(0);
    try {
      await runsApi.addPoints(token, { runId, points: batch });
    } catch {
      // Re-queue on failure (best-effort)
      pendingPointsRef.current.unshift(...batch);
    }
  }, [token, runId]);

  const { position, error: gpsError } = useGPS({
    enabled: status === 'active' || status === 'loop_closeable',
    onPosition: (pos) => {
      // Only record high-accuracy GPS points during a run
      if (pos.accuracy > MAX_GPS_ACCURACY_M) return;
      addPoint(pos.lng, pos.lat);
      pendingPointsRef.current.push({
        lat: pos.lat,
        lng: pos.lng,
        accuracy: pos.accuracy,
        recordedAt: new Date(pos.timestamp).toISOString(),
      });

      // Promote status to loop_closeable when loop is closeable
      if (status === 'active' && isLoopClosed) {
        setLoopCloseable();
      }
    },
  });

  const handleStart = useCallback(async () => {
    if (!token) return;
    const { runId: newRunId } = await runsApi.start(token);
    startRun(newRunId);

    // Start batch flush interval
    batchTimerRef.current = setInterval(flushPoints, GPS_BATCH_INTERVAL_MS);
  }, [token, startRun, flushPoints]);

  const handleStop = useCallback(async () => {
    if (!token || !runId) return;

    // Stop batch timer
    if (batchTimerRef.current) {
      clearInterval(batchTimerRef.current);
      batchTimerRef.current = null;
    }

    // Flush any remaining buffered points
    await flushPoints();

    const capture = await runsApi.end(token, { runId });
    endRun(capture);
  }, [token, runId, flushPoints, endRun]);

  const handleReset = useCallback(() => {
    if (batchTimerRef.current) {
      clearInterval(batchTimerRef.current);
      batchTimerRef.current = null;
    }
    pendingPointsRef.current = [];
    reset();
  }, [reset]);

  return {
    status,
    points,
    position,
    gpsError,
    isLoopClosed,
    handleStart,
    handleStop,
    handleReset,
  };
}

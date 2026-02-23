'use client';

import { create } from 'zustand';
import type { TerritoryCapture } from '@conquer/shared';

type RunStatus = 'idle' | 'active' | 'loop_closeable' | 'completed';

interface RunState {
  runId: string | null;
  status: RunStatus;
  points: [number, number][]; // [lng, lat]
  startTime: number | null;
  lastCapture: TerritoryCapture | null;
  // Actions
  startRun: (runId: string) => void;
  addPoint: (lng: number, lat: number) => void;
  setLoopCloseable: () => void;
  endRun: (capture: TerritoryCapture) => void;
  reset: () => void;
}

export const useRunStore = create<RunState>((set) => ({
  runId: null,
  status: 'idle',
  points: [],
  startTime: null,
  lastCapture: null,

  startRun: (runId) =>
    set({ runId, status: 'active', points: [], startTime: Date.now(), lastCapture: null }),

  addPoint: (lng, lat) =>
    set((s) => ({ points: [...s.points, [lng, lat]] })),

  setLoopCloseable: () =>
    set((s) => (s.status === 'active' ? { status: 'loop_closeable' } : {})),

  endRun: (capture) =>
    set({ status: 'completed', lastCapture: capture }),

  reset: () =>
    set({ runId: null, status: 'idle', points: [], startTime: null, lastCapture: null }),
}));

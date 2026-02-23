'use client';

import { formatDistance } from '@/lib/geo';

interface RunStatsProps {
  points: [number, number][];
  startTime: number | null;
}

function elapsedMs(startTime: number | null): number {
  if (!startTime) return 0;
  return Date.now() - startTime;
}

function formatTime(ms: number): string {
  const s = Math.floor(ms / 1000);
  const m = Math.floor(s / 60);
  const h = Math.floor(m / 60);
  if (h > 0) return `${h}:${String(m % 60).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
  return `${String(m).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

export function RunStats({ points, startTime }: RunStatsProps) {
  const elapsed = elapsedMs(startTime);

  return (
    <div className="flex gap-4 bg-black/60 rounded-full px-4 py-2 text-xs text-white">
      <span>{formatTime(elapsed)}</span>
      <span>·</span>
      <span>{points.length} pts</span>
    </div>
  );
}

'use client';

import { LOOP_CLOSE_RADIUS_M } from '@conquer/shared';

interface LoopIndicatorProps {
  distanceToCloseM: number;
}

export function LoopIndicator({ distanceToCloseM }: LoopIndicatorProps) {
  if (distanceToCloseM === Infinity || distanceToCloseM > 500) return null;

  const pct = Math.max(0, 1 - distanceToCloseM / LOOP_CLOSE_RADIUS_M);
  const isClose = distanceToCloseM <= LOOP_CLOSE_RADIUS_M;

  return (
    <div className="flex items-center gap-2 bg-black/60 rounded-full px-3 py-1 text-xs text-white">
      <div className="w-16 h-1.5 bg-white/20 rounded-full overflow-hidden">
        <div
          className="h-full rounded-full transition-all duration-300"
          style={{
            width: `${Math.min(pct * 100, 100)}%`,
            backgroundColor: isClose ? '#00C853' : '#FF4500',
          }}
        />
      </div>
      <span>{isClose ? 'Loop ready!' : `${Math.round(distanceToCloseM)}m to close`}</span>
    </div>
  );
}

'use client';

import { useEffect, useState } from 'react';
import { leaderboardApi } from '@/lib/api';
import { BottomNav } from '@/components/layout/BottomNav';
import { formatArea } from '@/lib/geo';
import type { LeaderboardEntry } from '@conquer/shared';

export default function LeaderboardPage() {
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    leaderboardApi
      .get()
      .then(setEntries)
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="min-h-screen bg-black text-white pb-20">
      <div className="px-4 pt-12 pb-4">
        <h1 className="text-2xl font-black text-orange-500">LEADERBOARD</h1>
        <p className="text-white/40 text-sm mt-0.5">Top 50 conquerors</p>
      </div>

      {loading ? (
        <div className="flex justify-center mt-16 text-white/40">Loading…</div>
      ) : (
        <ul className="px-4 space-y-2">
          {entries.map((entry) => (
            <li
              key={entry.userId}
              className="flex items-center gap-3 bg-white/5 rounded-xl px-4 py-3"
            >
              <span className="text-white/40 text-sm w-6 text-right">{entry.rank}</span>
              <div
                className="w-3 h-3 rounded-full shrink-0"
                style={{ backgroundColor: entry.color }}
              />
              <span className="flex-1 font-semibold truncate">{entry.handle}</span>
              <span className="text-orange-400 text-sm font-mono">
                {formatArea(entry.totalAreaM2)}
              </span>
            </li>
          ))}
          {entries.length === 0 && (
            <p className="text-center text-white/30 mt-16">No conquests yet.</p>
          )}
        </ul>
      )}

      <BottomNav />
    </div>
  );
}

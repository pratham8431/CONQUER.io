'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { usersApi } from '@/lib/api';
import { useAuthStore } from '@/store/useAuthStore';
import { BottomNav } from '@/components/layout/BottomNav';
import { formatArea, formatDistance } from '@/lib/geo';
import type { UserProfile } from '@conquer/shared';

export default function ProfilePage() {
  const router = useRouter();
  const { user, token, clearAuth } = useAuthStore();
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!token || !user) {
      router.push('/login');
      return;
    }
    usersApi
      .getProfile(user.id)
      .then(setProfile)
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [token, user, router]);

  if (!user) return null;

  const handleLogout = () => {
    clearAuth();
    router.push('/login');
  };

  return (
    <div className="min-h-screen bg-black text-white pb-20">
      <div className="px-4 pt-12 pb-6">
        <div className="flex items-center gap-3">
          <div
            className="w-12 h-12 rounded-full border-2"
            style={{ backgroundColor: user.color, borderColor: user.color }}
          />
          <div>
            <h1 className="text-xl font-black">{user.handle}</h1>
            <p className="text-white/40 text-sm">Conqueror</p>
          </div>
        </div>
      </div>

      {loading ? (
        <div className="flex justify-center mt-8 text-white/40">Loading…</div>
      ) : profile ? (
        <div className="px-4 space-y-3">
          <Stat label="Territory Owned" value={formatArea(profile.totalAreaM2)} color={user.color} />
          <Stat label="Total Runs" value={String(profile.totalRuns)} />
          <Stat label="Total Distance" value={formatDistance(profile.totalDistanceM)} />
        </div>
      ) : null}

      <div className="px-4 mt-8">
        <button
          onClick={handleLogout}
          className="w-full border border-white/20 text-white/60 rounded-xl py-3 text-sm hover:bg-white/5 transition-colors"
        >
          Log Out
        </button>
      </div>

      <BottomNav />
    </div>
  );
}

function Stat({ label, value, color }: { label: string; value: string; color?: string }) {
  return (
    <div className="bg-white/5 rounded-xl px-4 py-4">
      <p className="text-white/40 text-xs mb-1">{label}</p>
      <p className="text-xl font-bold" style={color ? { color } : {}}>
        {value}
      </p>
    </div>
  );
}

'use client';

import { useCallback, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import type mapboxgl from 'mapbox-gl';
import { MapCanvas } from '@/components/map/MapCanvas';
import { TerritoryLayer } from '@/components/map/TerritoryLayer';
import { RunPolyline } from '@/components/map/RunPolyline';
import { UserDot } from '@/components/map/UserDot';
import { CaptureOverlay } from '@/components/map/CaptureOverlay';
import { RunControls } from '@/components/run/RunControls';
import { LoopIndicator } from '@/components/run/LoopIndicator';
import { RunStats } from '@/components/run/RunStats';
import { BottomNav } from '@/components/layout/BottomNav';
import { Toast } from '@/components/ui/Toast';
import { useRunSession } from '@/hooks/useRunSession';
import { useAuthStore } from '@/store/useAuthStore';
import { useRunStore } from '@/store/useRunStore';
import { useLoopDetection } from '@/hooks/useLoopDetection';
import { useGPS } from '@/hooks/useGPS';

export default function MapPage() {
  const router = useRouter();
  const { user, token } = useAuthStore();
  const mapRef = useRef<mapboxgl.Map | null>(null);
  const [mapReady, setMapReady] = useState(false);
  const [toast, setToast] = useState<{ msg: string; type: 'success' | 'error' | 'info' } | null>(
    null
  );

  const { status, points, startTime, lastCapture, reset } = useRunStore();
  const { handleStart, handleStop } = useRunSession();
  const { distanceToCloseM } = useLoopDetection(points);
  const { position } = useGPS({ enabled: true });

  // Redirect to login if unauthenticated
  if (!token || !user) {
    router.push('/login');
    return null;
  }

  const handleMapReady = useCallback((map: mapboxgl.Map) => {
    mapRef.current = map;
    setMapReady(true);
  }, []);

  const handleStartRun = async () => {
    try {
      await handleStart();
    } catch {
      setToast({ msg: 'Failed to start run', type: 'error' });
    }
  };

  const handleStopRun = async () => {
    try {
      await handleStop();
    } catch {
      setToast({ msg: 'Failed to end run', type: 'error' });
    }
  };

  const handleDismissCapture = () => {
    reset();
  };

  return (
    <div className="relative w-full h-screen overflow-hidden">
      {/* Map */}
      <MapCanvas onMapReady={handleMapReady} />

      {/* Map layers (rendered after map is ready) */}
      {mapReady && mapRef.current && (
        <>
          <TerritoryLayer map={mapRef.current} />
          {(status === 'active' || status === 'loop_closeable') && (
            <RunPolyline map={mapRef.current} points={points} color={user.color} />
          )}
          <UserDot map={mapRef.current} position={position} />
        </>
      )}

      {/* Capture overlay */}
      <CaptureOverlay
        capture={lastCapture}
        userColor={user.color}
        onDismiss={handleDismissCapture}
      />

      {/* Run HUD — bottom overlay above nav */}
      <div className="absolute bottom-20 inset-x-0 flex flex-col items-center gap-3 pb-2 z-10">
        {(status === 'active' || status === 'loop_closeable') && (
          <>
            <LoopIndicator distanceToCloseM={distanceToCloseM} />
            <RunStats points={points} startTime={startTime} />
          </>
        )}
        <RunControls
          status={status}
          onStart={handleStartRun}
          onStop={handleStopRun}
          userColor={user.color}
        />
      </div>

      {/* Toast */}
      {toast && <Toast message={toast.msg} type={toast.type} />}

      <BottomNav />
    </div>
  );
}

'use client';

import { motion, AnimatePresence } from 'framer-motion';
import { formatArea } from '@/lib/geo';
import type { TerritoryCapture } from '@conquer/shared';

interface CaptureOverlayProps {
  capture: TerritoryCapture | null;
  userColor: string;
  onDismiss: () => void;
}

export function CaptureOverlay({ capture, userColor, onDismiss }: CaptureOverlayProps) {
  const visible = !!capture?.success;

  return (
    <AnimatePresence>
      {visible && capture && (
        <motion.div
          className="absolute inset-0 flex flex-col items-center justify-center z-10 pointer-events-none"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.4 }}
        >
          {/* Background pulse */}
          <motion.div
            className="absolute inset-0"
            style={{ backgroundColor: userColor }}
            initial={{ opacity: 0 }}
            animate={{ opacity: [0, 0.25, 0] }}
            transition={{ duration: 1.2, times: [0, 0.3, 1] }}
          />

          {/* Card */}
          <motion.div
            className="relative bg-black/80 rounded-2xl px-8 py-6 text-center pointer-events-auto"
            initial={{ scale: 0.7, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.7, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 300, damping: 20 }}
          >
            <div className="text-4xl font-black text-white mb-1">CONQUERED</div>
            <div className="text-2xl font-bold" style={{ color: userColor }}>
              +{formatArea(capture.capturedAreaM2 ?? 0)}
            </div>
            {(capture.stolenAreaM2 ?? 0) > 0 && (
              <div className="text-sm text-orange-400 mt-1">
                Stole {formatArea(capture.stolenAreaM2!)} from others
              </div>
            )}
            <button
              className="mt-4 px-6 py-2 rounded-full text-sm font-semibold text-black"
              style={{ backgroundColor: userColor }}
              onClick={onDismiss}
            >
              Continue
            </button>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

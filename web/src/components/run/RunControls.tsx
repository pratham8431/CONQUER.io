'use client';

import { motion } from 'framer-motion';

type RunStatus = 'idle' | 'active' | 'loop_closeable' | 'completed';

interface RunControlsProps {
  status: RunStatus;
  onStart: () => void;
  onStop: () => void;
  userColor?: string;
}

export function RunControls({ status, onStart, onStop, userColor = '#FF4500' }: RunControlsProps) {
  if (status === 'idle') {
    return (
      <motion.button
        className="w-20 h-20 rounded-full text-white font-bold text-sm shadow-lg"
        style={{ backgroundColor: userColor }}
        whileTap={{ scale: 0.92 }}
        onClick={onStart}
      >
        START
      </motion.button>
    );
  }

  if (status === 'active') {
    return (
      <motion.button
        className="w-20 h-20 rounded-full bg-white/20 border-2 border-white/40 text-white font-bold text-xs"
        whileTap={{ scale: 0.92 }}
        onClick={onStop}
      >
        STOP
      </motion.button>
    );
  }

  if (status === 'loop_closeable') {
    return (
      <motion.button
        className="w-20 h-20 rounded-full text-black font-bold text-xs shadow-lg"
        style={{ backgroundColor: userColor }}
        animate={{ scale: [1, 1.05, 1] }}
        transition={{ repeat: Infinity, duration: 1.2 }}
        whileTap={{ scale: 0.92 }}
        onClick={onStop}
      >
        CLOSE LOOP
      </motion.button>
    );
  }

  return null;
}

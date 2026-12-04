'use client';

import React from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { APPLE_INTERACTIVE_SPRING } from '@/lib/motion-physics';

/**
 * Pure GPU-composited FLIP list container (`AnimatePresence mode="popLayout"` + `layout="position"`).
 * Smoothly glides rows into place on add/delete/filter without animating width/height.
 */
export const SmoothListContainer: React.FC<{
  children: React.ReactNode;
  className?: string;
}> = ({ children, className = '' }) => {
  return (
    <div className={className}>
      <AnimatePresence mode="popLayout" initial={false}>
        {children}
      </AnimatePresence>
    </div>
  );
};

export const SmoothListItem: React.FC<{
  children: React.ReactNode;
  className?: string;
}> = ({ children, className = '' }) => {
  const prefersReducedMotion = useReducedMotion();

  if (prefersReducedMotion) {
    return <div className={className}>{children}</div>;
  }

  return (
    <motion.div
      layout="position"
      initial={{ opacity: 0, y: 8, scale: 0.985 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: -6, scale: 0.98, transition: { duration: 0.14 } }}
      transition={APPLE_INTERACTIVE_SPRING}
      className={`will-change-transform ${className}`}
    >
      {children}
    </motion.div>
  );
};

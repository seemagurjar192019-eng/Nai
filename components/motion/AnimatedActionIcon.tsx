'use client';

import React from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { APPLE_INTERACTIVE_SPRING, BOUNCY_SPRING } from './SpatialMotionEngine';

export interface AnimatedActionIconProps {
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
  active?: boolean;
  scrubbed?: boolean;
  /** Semantic animation flavor matching the icon metaphor (settings gear tilt, home pop, mic pulse, etc.) */
  variant?: 'pop' | 'gear' | 'bounce' | 'tilt';
  className?: string;
  strokeWidth?: number;
}

/**
 * GPU-only micro-animated Lucide icon wrapper (`pqoqubbw/icons` style kinetic feedback).
 * Uses scale / translate / rotate transforms strictly on compositor layers.
 */
export const AnimatedActionIcon: React.FC<AnimatedActionIconProps> = ({
  icon: Icon,
  active = false,
  scrubbed = false,
  variant = 'pop',
  className = 'w-[19px] h-[19px] shrink-0',
  strokeWidth = 1.6,
}) => {
  const prefersReducedMotion = useReducedMotion();

  if (prefersReducedMotion) {
    return <Icon className={className} strokeWidth={strokeWidth} />;
  }

  const getAnimateProps = () => {
    if (scrubbed) {
      return {
        scale: 1.2,
        y: -2,
        rotate: variant === 'gear' ? 24 : variant === 'tilt' ? -6 : 0,
      };
    }
    if (active) {
      if (variant === 'gear') {
        return { scale: 1.2, rotate: 36, y: -0.5 };
      }
      if (variant === 'bounce') {
        return { scale: 1.22, y: -2.5, rotate: 0 };
      }
      if (variant === 'tilt') {
        return { scale: 1.2, rotate: -8, y: -0.5 };
      }
      return { scale: 1.2, y: -0.5, rotate: 0 };
    }
    return { scale: 1, y: 0, rotate: 0 };
  };

  return (
    <motion.span
      animate={getAnimateProps()}
      transition={
        active && !scrubbed
          ? { type: 'tween', duration: 0.26, ease: [0.22, 1, 0.36, 1] }
          : APPLE_INTERACTIVE_SPRING
      }
      className="relative z-10 inline-flex items-center justify-center shrink-0 will-change-transform"
    >
      <Icon
        className={className}
        strokeWidth={active || scrubbed ? Math.min(2.1, strokeWidth + 0.35) : strokeWidth}
      />
    </motion.span>
  );
};

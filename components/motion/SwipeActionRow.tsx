'use client';

import React, { useRef, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { useDrag } from '@use-gesture/react';
import { haptics } from '@/utils/haptics';
import { SNAPPY_SPRING } from './SpatialMotionEngine';

const SWIPE_THRESHOLD = 60;

export interface SwipeActionRowProps {
  children: React.ReactNode;
  rightLabel: string;
  rightIcon: React.ReactNode;
  onSwipeRight: () => void;
  leftLabel: string;
  leftIcon: React.ReactNode;
  onSwipeLeft: () => void;
  leftTone?: 'danger' | 'neutral' | 'amber';
  className?: string;
}

/**
 * 120fps Compositor Horizontal Swipe Row:
 * - Swipe Right -> Quick Add / Record Payment (Emerald Green pill)
 * - Swipe Left -> Delete / Settle / Quick Secondary Action (Coral Red or Amber pill)
 * - Never blocks vertical page scroll (`touchAction: 'pan-y'`)
 */
export const SwipeActionRow: React.FC<SwipeActionRowProps> = ({
  children,
  rightLabel,
  rightIcon,
  onSwipeRight,
  leftLabel,
  leftIcon,
  onSwipeLeft,
  leftTone = 'danger',
  className = 'rounded-[22px]',
}) => {
  const prefersReducedMotion = useReducedMotion();
  const [dragX, setDragX] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const crossedRef = useRef<'none' | 'right' | 'left'>('none');

  const bind = useDrag(
    ({ down, movement: [mx], tap }) => {
      if (tap) {
        setDragX(0);
        setIsDragging(false);
        crossedRef.current = 'none';
        return;
      }
      if (down) {
        const clamped = Math.max(-118, Math.min(118, mx * 0.8));
        setIsDragging(true);
        setDragX(clamped);

        if (mx > SWIPE_THRESHOLD && crossedRef.current !== 'right') {
          crossedRef.current = 'right';
          haptics.swipe();
        } else if (mx < -SWIPE_THRESHOLD && crossedRef.current !== 'left') {
          crossedRef.current = 'left';
          haptics.swipe();
        } else if (Math.abs(mx) <= SWIPE_THRESHOLD) {
          crossedRef.current = 'none';
        }
      } else {
        setIsDragging(false);
        setDragX(0);
        crossedRef.current = 'none';
        if (mx > SWIPE_THRESHOLD) {
          onSwipeRight();
        } else if (mx < -SWIPE_THRESHOLD) {
          onSwipeLeft();
        }
      }
    },
    {
      axis: 'x',
      filterTaps: true,
      threshold: 12,
    }
  );

  const rightPillVisible = dragX > 12;
  const leftPillVisible = dragX < -12;
  const rightProgress = Math.max(0, Math.min(1, dragX / SWIPE_THRESHOLD));
  const leftProgress = Math.max(0, Math.min(1, -dragX / SWIPE_THRESHOLD));

  const leftToneClasses =
    leftTone === 'danger'
      ? 'ios-liquid-glass-tinted-udhar text-[var(--credit-red)]'
      : leftTone === 'amber'
        ? 'bg-[var(--alert-tint)] text-[var(--alert-amber)]'
        : 'bg-[var(--brand)] text-[var(--brand-fg)]';

  return (
    <div className={`relative touch-pan-y overflow-hidden ${className}`}>
      {/* Behind-Row Swipe Reveal Pills */}
      <div
        aria-hidden="true"
        className="absolute inset-0 flex items-center justify-between px-3 pointer-events-none"
      >
        <motion.span
          animate={{
            scale: rightPillVisible ? (rightProgress >= 1 ? 1.04 : 0.94) : 0.76,
            opacity: rightPillVisible ? 1 : 0,
          }}
          transition={SNAPPY_SPRING}
          className="min-h-[38px] px-3.5 rounded-full ios-liquid-glass-tinted-jama text-[var(--debit-green)] inline-flex items-center gap-1.5 text-xs font-bold shadow-sm"
        >
          {rightIcon}
          <span>{rightLabel}</span>
        </motion.span>

        <motion.span
          animate={{
            scale: leftPillVisible ? (leftProgress >= 1 ? 1.04 : 0.94) : 0.76,
            opacity: leftPillVisible ? 1 : 0,
          }}
          transition={SNAPPY_SPRING}
          className={`min-h-[38px] px-3.5 rounded-full inline-flex items-center gap-1.5 text-xs font-bold shadow-sm ${leftToneClasses}`}
        >
          {leftIcon}
          <span>{leftLabel}</span>
        </motion.span>
      </div>

      <motion.div
        {...(bind() as Record<string, unknown>)}
        style={{ touchAction: 'pan-y' }}
        animate={prefersReducedMotion ? undefined : { x: dragX }}
        transition={isDragging ? { duration: 0 } : SNAPPY_SPRING}
        className="relative will-change-transform"
      >
        {children}
      </motion.div>
    </div>
  );
};

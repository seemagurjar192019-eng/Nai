'use client';

import React, { useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { getAvatarColor } from '@/lib/i18n';
import { APPLE_EASE, SNAPPY_SPRING } from './SpatialMotionEngine';

export interface ProfileAvatarProps {
  src?: string | null;
  fallbackSrc?: string | null;
  name: string;
  sizeClass?: string;
  textClass?: string;
  className?: string;
  alt?: string;
  monochromeFallback?: boolean;
  /** Optional changing key/version to emit a subtle GPU ring pulse after upload */
  pulseOnUpdate?: boolean;
}

/**
 * Animated GPU-only avatar with smooth cross-fade + spring swap on upload/change,
 * automatic monogram fallback on empty/broken image, and zero layout thrash.
 */
export const ProfileAvatar: React.FC<ProfileAvatarProps> = ({
  src,
  fallbackSrc,
  name,
  sizeClass = 'w-10 h-10',
  textClass = 'text-sm',
  className = '',
  alt,
  monochromeFallback = false,
  pulseOnUpdate = false,
}) => {
  const prefersReducedMotion = useReducedMotion();
  const [failedSrc, setFailedSrc] = useState<string | null>(null);

  const cleanSrc = src && src.trim() && failedSrc !== src ? src.trim() : '';
  const cleanFallbackSrc =
    !cleanSrc && fallbackSrc && fallbackSrc.trim() && failedSrc !== fallbackSrc
      ? fallbackSrc.trim()
      : '';
  const resolvedImg = cleanSrc || cleanFallbackSrc;
  const initialLetter = (name || 'U').trim().charAt(0).toUpperCase() || 'U';
  const avatarKey = resolvedImg ? `img:${resolvedImg.slice(0, 64)}` : `mono:${initialLetter}`;

  return (
    <span
      className={`relative inline-flex items-center justify-center rounded-full overflow-hidden shrink-0 ${sizeClass} ${className}`}
    >
      <AnimatePresence mode="wait" initial={false}>
        {resolvedImg ? (
          <motion.img
            key={avatarKey}
            src={resolvedImg}
            alt={alt || name || 'Avatar'}
            referrerPolicy="no-referrer"
            onError={() => setFailedSrc(resolvedImg)}
            initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.86 }}
            animate={prefersReducedMotion ? { opacity: 1 } : { opacity: 1, scale: 1 }}
            exit={
              prefersReducedMotion
                ? { opacity: 0 }
                : { opacity: 0, scale: 0.9, transition: { duration: 0.14, ease: APPLE_EASE } }
            }
            transition={SNAPPY_SPRING}
            className={`w-full h-full object-cover will-change-transform ${
              !cleanSrc && monochromeFallback ? 'grayscale contrast-125' : ''
            }`}
          />
        ) : (
          <motion.span
            key={avatarKey}
            initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.86 }}
            animate={prefersReducedMotion ? { opacity: 1 } : { opacity: 1, scale: 1 }}
            exit={
              prefersReducedMotion
                ? { opacity: 0 }
                : { opacity: 0, scale: 0.9, transition: { duration: 0.14, ease: APPLE_EASE } }
            }
            transition={SNAPPY_SPRING}
            style={
              monochromeFallback
                ? undefined
                : { backgroundColor: getAvatarColor(name || 'Ucred') }
            }
            className={`w-full h-full font-display font-bold flex items-center justify-center will-change-transform ${textClass} ${
              monochromeFallback
                ? 'bg-[var(--brand)] text-[var(--brand-fg)]'
                : 'text-white'
            }`}
          >
            {initialLetter}
          </motion.span>
        )}
      </AnimatePresence>

      {pulseOnUpdate && cleanSrc && !prefersReducedMotion && (
        <motion.span
          key={`ring-${cleanSrc.slice(0, 48)}`}
          aria-hidden="true"
          initial={{ opacity: 0.65, scale: 0.92 }}
          animate={{ opacity: 0, scale: 1.25 }}
          transition={{ duration: 0.48, ease: APPLE_EASE }}
          className="pointer-events-none absolute inset-0 rounded-full border-2 border-[var(--brand)] will-change-transform"
        />
      )}
    </span>
  );
};

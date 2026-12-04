import { APPLE_INTERACTIVE_SPRING } from '@/lib/motion-physics';

export { APPLE_INTERACTIVE_SPRING };

export const APPLE_EASE = [0.22, 1, 0.36, 1] as const;

export const SPATIAL_SPRING = APPLE_INTERACTIVE_SPRING;

export const SNAPPY_SPRING = APPLE_INTERACTIVE_SPRING;

export const GENTLE_SPRING = {
  type: 'spring' as const,
  stiffness: 360,
  damping: 30,
  mass: 0.8,
};

export const BOUNCY_SPRING = {
  type: 'spring' as const,
  stiffness: 560,
  damping: 26,
  mass: 0.65,
};

export const SPATIAL_TRANSITION = {
  layout: SPATIAL_SPRING,
  opacity: { duration: 0.16, ease: APPLE_EASE },
};

/**
 * YouTube-style directional scroll chrome glide:
 * Keeps element visible while gliding out of frame, fading softly near the end;
 * fades back in immediately while gliding back into frame.
 */
export function getChromeGlideTransition(visible: boolean) {
  return {
    y: {
      type: 'spring' as const,
      stiffness: visible ? 340 : 280,
      damping: visible ? 30 : 32,
      mass: 0.78,
    },
    opacity: {
      duration: visible ? 0.16 : 0.2,
      delay: visible ? 0 : 0.06,
      ease: APPLE_EASE,
    },
  };
}

export const TAB_PAGE_TRANSITION = {
  duration: 0.18,
  ease: APPLE_EASE,
};

export const TACTILE_TAP_ANIMATION = {
  scale: 0.965,
  transition: SNAPPY_SPRING,
};

export const ICON_TAP_ANIMATION = {
  scale: 0.91,
  transition: SNAPPY_SPRING,
};

export const CARD_HOVER_ANIMATION = {
  y: -2,
  transition: SPATIAL_SPRING,
};

export function getSpatialLayoutId(prefix: string, id: string | number): string {
  return `spatial-${prefix}-${id}`;
}

export function calculateStaggerDelay(idx: number, maxCap = 8, step = 0.018): number {
  return Math.min(idx, maxCap) * step;
}

export function isPrimaryPointerDown(e: { button?: number; pointerType?: string }): boolean {
  return e.pointerType !== 'mouse' || e.button === 0 || e.button === undefined;
}


/**
 * Pure GPU-composited motion math utilities for 120fps iOS physics.
 * Zero DOM dependencies — unit tested directly via `node --test`.
 */

export interface AppleSpringConfig {
  type: 'spring';
  stiffness: number;
  damping: number;
  mass: number;
}

/**
 * Primary Apple iOS interruptible spring:
 * fast initial impulse (stiffness 520), crisp zero-bounce settling (damping 32, mass 0.65).
 */
export const APPLE_INTERACTIVE_SPRING: AppleSpringConfig = {
  type: 'spring',
  stiffness: 520,
  damping: 32,
  mass: 0.65,
};

export interface DropletSlotMetrics {
  left: number;
  width: number;
  center: number;
}

export interface DropletGpuTransform {
  /** Translate X relative to dock left edge (applied with base width `baseWidth` centered) */
  x: number;
  /** Pure GPU horizontal scale factor (`width / baseWidth`), avoiding CSS `width` layout triggers */
  scaleX: number;
  /** Pure GPU vertical scale factor during active touch scrub */
  scaleY: number;
}

export const DOCK_DROPLET_BASE_WIDTH = 100;

/**
 * Computes pure GPU transform values (`x`, `scaleX`, `scaleY`) for the floating dock lens droplet.
 * Because the element uses fixed width `baseWidth` (`transform-origin: center`), centering it at
 * `targetCenter - baseWidth / 2` and scaling by `targetWidth / baseWidth` preserves exact slot
 * alignment without ever mutating CSS `width`.
 */
export function computeDropletTransform(params: {
  slot: DropletSlotMetrics | undefined;
  navWidth: number;
  pointerRelX?: number;
  isScrubbing: boolean;
  baseWidth?: number;
}): DropletGpuTransform {
  const baseWidth = params.baseWidth ?? DOCK_DROPLET_BASE_WIDTH;
  const slot = params.slot;
  if (!slot || slot.width <= 0 || params.navWidth <= 0) {
    return { x: 0, scaleX: 0.64, scaleY: 1 };
  }

  const targetWidth = Math.max(44, slot.width - 4);
  const halfW = targetWidth / 2;

  let targetCenter = slot.center;
  if (params.isScrubbing && typeof params.pointerRelX === 'number' && Number.isFinite(params.pointerRelX)) {
    const minCenter = 4 + halfW;
    const maxCenter = Math.max(minCenter, params.navWidth - 4 - halfW);
    targetCenter = Math.max(minCenter, Math.min(maxCenter, params.pointerRelX));
  }

  const magnifyX = params.isScrubbing ? 1.12 : 1;
  const magnifyY = params.isScrubbing ? 1.16 : 1;

  return {
    x: Math.round((targetCenter - baseWidth / 2) * 100) / 100,
    scaleX: Math.round(((targetWidth / baseWidth) * magnifyX) * 1000) / 1000,
    scaleY: magnifyY,
  };
}

/**
 * Vaul-style bottom sheet flick/displacement dismissal check.
 * Dismisses on intentional downward displacement OR rapid downward flick velocity.
 */
export function shouldDismissSheetDrag(params: {
  offsetY: number;
  velocityY: number;
  distanceThreshold?: number;
  velocityThreshold?: number;
}): boolean {
  const distLimit = params.distanceThreshold ?? 110;
  const velLimit = params.velocityThreshold ?? 420;
  if (params.offsetY > distLimit) return true;
  if (params.velocityY > velLimit && params.offsetY > 18) return true;
  return false;
}

/**
 * Normalized 0..1 background scale recovery ratio as user drags a bottom sheet downward.
 */
export function computeSheetDragRatio(offsetY: number, fullDistance = 220): number {
  if (!Number.isFinite(offsetY) || offsetY <= 0 || fullDistance <= 0) return 0;
  return Math.max(0, Math.min(1, offsetY / fullDistance));
}

/**
 * Maps drag progress (0 = open sheet, 1 = fully dragged down) to background container scale (0.96 -> 1.0).
 */
export function computeBackgroundDepthScale(isModalOpen: boolean, dragProgress: number): number {
  if (!isModalOpen) return 1;
  const clamped = Math.max(0, Math.min(1, Number.isFinite(dragProgress) ? dragProgress : 0));
  return Math.round((0.96 + clamped * 0.04) * 10000) / 10000;
}

/**
 * Evaluates subtle elastic horizontal stretch for switches/pills during state travel.
 */
export function computeElasticStretchScaleX(travelDistanceRatio: number, maxStretch = 1.18): number {
  const clamped = Math.max(0, Math.min(1, Number.isFinite(travelDistanceRatio) ? travelDistanceRatio : 0));
  return Math.round((1 + (maxStretch - 1) * clamped) * 1000) / 1000;
}

/**
 * Pure tap vs scroll movement threshold helper (prevents firing tap feedback mid-scroll).
 */
export function isPointerMovementTap(dx: number, dy: number, maxSlopPx = 8): boolean {
  return Math.hypot(dx, dy) <= maxSlopPx;
}

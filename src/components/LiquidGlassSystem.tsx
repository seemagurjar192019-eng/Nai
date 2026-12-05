'use client';

import React, { useEffect, useSyncExternalStore } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import LiquidGlass from 'liquid-glass-react';
import {
  APPLE_INTERACTIVE_SPRING,
  computeBackgroundDepthScale,
} from '@/lib/motion-physics';
import { getHapticsEnabled, haptics } from '@/utils/haptics';

export { LiquidGlass };

export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}

export type LiquidGlassTier =
  | 'clear'
  | 'regular'
  | 'thick'
  | 'tinted-jama'
  | 'tinted-udhar';

export interface LiquidGlassElevationToken {
  tier: LiquidGlassTier;
  className: string;
  lightBackground: string;
  darkBackground: string;
  backdropFilter: string;
  lightBorder: string;
  darkBorder: string;
  boxShadow: string;
}

/**
 * 5-Tier Apple iOS 26 Liquid Glass Elevation Architecture
 */
export const IOS26_ELEVATION_TOKENS: Record<LiquidGlassTier, LiquidGlassElevationToken> = {
  clear: {
    tier: 'clear',
    className: 'ios-liquid-glass-clear',
    lightBackground: 'rgba(255, 255, 255, 0.48)',
    darkBackground: 'rgba(28, 28, 30, 0.45)',
    backdropFilter: 'blur(20px) saturate(180%)',
    lightBorder: '0.5px solid rgba(255, 255, 255, 0.42)',
    darkBorder: '0.5px solid rgba(255, 255, 255, 0.14)',
    boxShadow:
      'inset 0 0.5px 0.5px rgba(255, 255, 255, 0.92), 0 4px 16px rgba(0, 0, 0, 0.04)',
  },
  regular: {
    tier: 'regular',
    className: 'ios-glass-regular',
    lightBackground: 'rgba(255, 255, 255, 0.62)',
    darkBackground: 'rgba(28, 28, 30, 0.62)',
    backdropFilter: 'blur(28px) saturate(190%)',
    lightBorder: '0.5px solid rgba(255, 255, 255, 0.48)',
    darkBorder: '0.5px solid rgba(255, 255, 255, 0.14)',
    boxShadow:
      'inset 0 0.5px 0.5px rgba(255, 255, 255, 0.95), 0 8px 24px rgba(0, 0, 0, 0.06)',
  },
  thick: {
    tier: 'thick',
    className: 'ios-glass-thick',
    lightBackground:
      'linear-gradient(180deg, rgba(255,255,255,0.78) 0%, rgba(255,255,255,0.52) 100%)',
    darkBackground:
      'linear-gradient(180deg, rgba(44,44,48,0.74) 0%, rgba(20,20,22,0.56) 100%)',
    backdropFilter: 'blur(36px) saturate(210%)',
    lightBorder: '0.5px solid rgba(255, 255, 255, 0.56)',
    darkBorder: '0.5px solid rgba(255, 255, 255, 0.16)',
    boxShadow:
      'inset 0 0.5px 0.5px rgba(255, 255, 255, 0.95), 0 12px 32px rgba(0, 0, 0, 0.10)',
  },
  'tinted-jama': {
    tier: 'tinted-jama',
    className: 'ios-glass-tinted ios-liquid-glass-tinted-jama',
    lightBackground: 'rgba(52, 199, 89, 0.12)',
    darkBackground: 'rgba(52, 199, 89, 0.16)',
    backdropFilter: 'blur(24px) saturate(180%)',
    lightBorder: '0.5px solid rgba(52, 199, 89, 0.30)',
    darkBorder: '0.5px solid rgba(52, 199, 89, 0.28)',
    boxShadow:
      'inset 0 0.5px 0.5px rgba(255, 255, 255, 0.72), 0 6px 20px rgba(52, 199, 89, 0.08)',
  },
  'tinted-udhar': {
    tier: 'tinted-udhar',
    className: 'ios-liquid-glass-tinted-udhar',
    lightBackground: 'rgba(255, 59, 48, 0.11)',
    darkBackground: 'rgba(255, 59, 48, 0.16)',
    backdropFilter: 'blur(24px) saturate(180%)',
    lightBorder: '0.5px solid rgba(255, 59, 48, 0.28)',
    darkBorder: '0.5px solid rgba(255, 59, 48, 0.28)',
    boxShadow:
      'inset 0 0.5px 0.5px rgba(255, 255, 255, 0.72), 0 6px 20px rgba(255, 59, 48, 0.08)',
  },
};

export const IOS26_SPRING = APPLE_INTERACTIVE_SPRING;

export const IOS26_TAP_SPRING = APPLE_INTERACTIVE_SPRING;

// =========================================================================
// GLOBAL MODAL DEPTH COORDINATOR (Background scale 0.96 <-> 1.0 + drag ratio)
// =========================================================================

export interface ModalDepthState {
  modalCount: number;
  dragProgress: number;
  isModalOpen: boolean;
  backgroundScale: number;
}

let activeModalCount = 0;
let activeSheetDragProgress = 0;
let depthSnapshot: ModalDepthState = {
  modalCount: 0,
  dragProgress: 0,
  isModalOpen: false,
  backgroundScale: 1,
};
const depthListeners = new Set<() => void>();

function recomputeDepthSnapshot(): void {
  const isModalOpen = activeModalCount > 0;
  const clampedDrag = isModalOpen ? Math.max(0, Math.min(1, activeSheetDragProgress)) : 0;
  const backgroundScale = computeBackgroundDepthScale(isModalOpen, clampedDrag);
  if (
    depthSnapshot.modalCount === activeModalCount &&
    depthSnapshot.dragProgress === clampedDrag &&
    depthSnapshot.isModalOpen === isModalOpen &&
    Math.abs(depthSnapshot.backgroundScale - backgroundScale) < 0.0005
  ) {
    return;
  }
  depthSnapshot = {
    modalCount: activeModalCount,
    dragProgress: clampedDrag,
    isModalOpen,
    backgroundScale,
  };
  depthListeners.forEach((listener) => listener());
}

export function registerModalDepth(): () => void {
  activeModalCount += 1;
  activeSheetDragProgress = 0;
  recomputeDepthSnapshot();
  let cleaned = false;
  return () => {
    if (cleaned) return;
    cleaned = true;
    activeModalCount = Math.max(0, activeModalCount - 1);
    if (activeModalCount === 0) {
      activeSheetDragProgress = 0;
    }
    recomputeDepthSnapshot();
  };
}

export function setSheetDragProgress(ratio: number): void {
  const next = Math.max(0, Math.min(1, Number.isFinite(ratio) ? ratio : 0));
  if (Math.abs(next - activeSheetDragProgress) < 0.008) return;
  activeSheetDragProgress = next;
  recomputeDepthSnapshot();
}

export function useModalDepthRegistration(open: boolean): void {
  useEffect(() => {
    if (!open) return;
    return registerModalDepth();
  }, [open]);
}

function subscribeDepth(listener: () => void): () => void {
  depthListeners.add(listener);
  return () => {
    depthListeners.delete(listener);
  };
}

function getDepthSnapshot(): ModalDepthState {
  return depthSnapshot;
}

export function useSheetBackgroundScale(): ModalDepthState {
  return useSyncExternalStore(subscribeDepth, getDepthSnapshot, getDepthSnapshot);
}

// =========================================================================
// DYNAMIC ISLAND NOTIFICATION BUS
// =========================================================================

export const UCRED_ISLAND_TOAST_EVENT = 'ucred:island-toast';

export interface IslandNotificationPayload {
  id?: string;
  kind?: 'added' | 'deleted' | 'info' | 'error';
  title: string;
  subtitle?: string;
  whatsappUrl?: string;
  durationMs?: number;
}

export function dispatchIslandToast(payload: IslandNotificationPayload): void {
  if (typeof window === 'undefined') return;
  try {
    window.dispatchEvent(
      new CustomEvent<IslandNotificationPayload>(UCRED_ISLAND_TOAST_EVENT, {
        detail: payload,
      })
    );
  } catch {
    // Ignore event dispatch issues in restricted environments
  }
}

let glassAudioCtx: AudioContext | null = null;

/**
 * Triggers subtle native-feel 8ms haptic pulse when supported by the device.
 */
export function triggerGlassHapticTap(durationMs = 6): void {
  if (!getHapticsEnabled()) return;
  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    try {
      navigator.vibrate(durationMs);
    } catch {
      // Ignore vibration restrictions in restricted webviews
    }
  }
}

/**
 * Synthesizes a subtle Web Audio API crystalline glass-tap harmonic shimmer
 * when entries are saved or primary confirmations complete.
 */
export function playGlassSaveMicroSound(): void {
  if (typeof window === 'undefined') return;
  try {
    if (window.localStorage.getItem('ucred_sound_enabled_v1') === 'false') return;
    const Ctx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return;
    if (!glassAudioCtx) {
      glassAudioCtx = new Ctx();
    }
    if (glassAudioCtx.state === 'suspended') {
      glassAudioCtx.resume().catch(() => {});
    }
    const now = glassAudioCtx.currentTime;
    const oscPrimary = glassAudioCtx.createOscillator();
    const oscHarmonic = glassAudioCtx.createOscillator();
    const gain = glassAudioCtx.createGain();

    oscPrimary.type = 'sine';
    oscPrimary.frequency.setValueAtTime(880, now);
    oscPrimary.frequency.exponentialRampToValueAtTime(1318.5, now + 0.055);

    oscHarmonic.type = 'triangle';
    oscHarmonic.frequency.setValueAtTime(1760, now);
    oscHarmonic.frequency.exponentialRampToValueAtTime(2093, now + 0.045);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.028, now + 0.005);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.085);

    oscPrimary.connect(gain);
    oscHarmonic.connect(gain);
    gain.connect(glassAudioCtx.destination);

    oscPrimary.start(now);
    oscHarmonic.start(now);
    oscPrimary.stop(now + 0.09);
    oscHarmonic.stop(now + 0.09);
  } catch {
    // Ignore audio context autoplay errors
  }
}

/**
 * Global hidden SVG Optical Refraction Filter (`#ios-liquid-glass`).
 * Provides smooth curved-lens edge bending on pill buttons and floating docks without WebGL lag.
 */
export const LiquidGlassFilter: React.FC = () => {
  return (
    <svg
      aria-hidden="true"
      width="0"
      height="0"
      style={{
        position: 'fixed',
        width: 0,
        height: 0,
        overflow: 'hidden',
        pointerEvents: 'none',
      }}
    >
      <defs>
        <filter
          id="ios-liquid-glass"
          x="-5%"
          y="-5%"
          width="110%"
          height="110%"
          colorInterpolationFilters="sRGB"
        >
          <feTurbulence
            type="fractalNoise"
            baseFrequency="0.015"
            numOctaves={2}
            seed={2}
            result="glassTurbulence"
          />
          <feGaussianBlur
            in="glassTurbulence"
            stdDeviation={1.5}
            result="glassSoftMap"
          />
          <feDisplacementMap
            in="SourceGraphic"
            in2="glassSoftMap"
            scale={6}
            xChannelSelector="R"
            yChannelSelector="G"
          />
        </filter>
      </defs>
    </svg>
  );
};

/**
 * Subtle non-interactive ambient light mesh behind `#F2F2F7` (Light) / `#000000` (OLED Dark).
 */
export const AmbientGlassBackdrop: React.FC = () => {
  return (
    <div
      aria-hidden="true"
      className="ios26-ambient-backdrop pointer-events-none fixed inset-0 z-0 overflow-hidden"
    >
      <div className="ios26-ambient-blob ios26-ambient-blob-top" />
      <div className="ios26-ambient-blob ios26-ambient-blob-mid" />
      <div className="ios26-ambient-blob ios26-ambient-blob-bottom" />
    </div>
  );
};

const emptySubscribe = () => () => {};

/**
 * Layout-safe client wrapper around `liquid-glass-react` for optional curved optical lens highlights.
 */
export const LiquidGlassOpticalLens: React.FC<{
  children: React.ReactNode;
  cornerRadius?: number;
  className?: string;
  overLight?: boolean;
}> = ({ children, cornerRadius = 28, className = '', overLight = true }) => {
  const isClient = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );

  if (!isClient) {
    return <div className={`ios-glass-regular ${className}`}>{children}</div>;
  }

  return (
    <div className={`relative overflow-hidden ${className}`}>
      <LiquidGlass
        displacementScale={28}
        blurAmount={0.08}
        saturation={165}
        aberrationIntensity={1.5}
        elasticity={0.08}
        cornerRadius={cornerRadius}
        overLight={overLight}
        padding="0px"
        mode="standard"
      >
        {children}
      </LiquidGlass>
    </div>
  );
};

export interface LiquidGlassSurfaceProps {
  tier?: LiquidGlassTier;
  className?: string;
  interactive?: boolean;
  onClick?: () => void;
  children: React.ReactNode;
}

/**
 * 5-Tier Liquid Glass container primitive with optional Framer Motion tactile squish.
 */
export const LiquidGlassSurface: React.FC<LiquidGlassSurfaceProps> = ({
  tier = 'regular',
  className = '',
  interactive = false,
  onClick,
  children,
}) => {
  const prefersReducedMotion = useReducedMotion();
  const tierClass = IOS26_ELEVATION_TOKENS[tier].className;

  if (!interactive) {
    return <div className={cn(tierClass, className)}>{children}</div>;
  }

  return (
    <motion.div
      whileTap={prefersReducedMotion ? undefined : { scale: 0.965 }}
      transition={IOS26_TAP_SPRING}
      onPointerDown={(e) => haptics.pointerTap(e)}
      onClick={(e) => {
        haptics.clickFallbackTap(e.detail);
        onClick?.();
      }}
      className={cn(tierClass, 'will-change-transform', className)}
    >
      {children}
    </motion.div>
  );
};

export interface SegmentedGlassItem<T extends string = string> {
  id: T;
  label: string;
}

export interface SegmentedGlassStripProps<T extends string> {
  ariaLabel: string;
  items: ReadonlyArray<SegmentedGlassItem<T>>;
  activeId: T;
  onSelect: (id: T) => void;
  layoutId: string;
  variant?: 'pills' | 'track';
  className?: string;
  scrollMask?: boolean;
}

/**
 * Interactive iOS 26 Segmented Pill Strip:
 * - Floating `layoutId` Liquid Glass glide indicator (stiffness 420, damping 30, mass 0.75)
 * - Supports hold & slide scrubbing across segments with 6ms haptic ticks
 * - Applies `.ios-pill-scroll-mask` edge fade when horizontally scrollable
 */
export function SegmentedGlassStrip<T extends string>({
  ariaLabel,
  items,
  activeId,
  onSelect,
  layoutId,
  variant = 'pills',
  className = '',
  scrollMask = true,
}: SegmentedGlassStripProps<T>): React.ReactElement {
  const prefersReducedMotion = useReducedMotion();
  const containerRef = React.useRef<HTMLDivElement | null>(null);
  const itemRefs = React.useRef<Record<string, HTMLButtonElement | null>>({});
  const scrubRef = React.useRef<{
    pointerId: number;
    startX: number;
    currentId: T;
    moved: boolean;
  } | null>(null);
  const suppressClickUntilRef = React.useRef(0);
  const [scrubHoverId, setScrubHoverId] = React.useState<T | null>(null);

  const findItemAtClientX = (clientX: number): T | null => {
    for (const item of items) {
      const btn = itemRefs.current[item.id];
      if (!btn) continue;
      const r = btn.getBoundingClientRect();
      if (clientX >= r.left && clientX <= r.right) {
        return item.id;
      }
    }
    let best: T | null = null;
    let bestDist = Number.POSITIVE_INFINITY;
    for (const item of items) {
      const btn = itemRefs.current[item.id];
      if (!btn) continue;
      const r = btn.getBoundingClientRect();
      const center = r.left + r.width / 2;
      const dist = Math.abs(clientX - center);
      if (dist < bestDist) {
        bestDist = dist;
        best = item.id;
      }
    }
    return best;
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    const hit = findItemAtClientX(e.clientX);
    if (!hit) return;
    if (hit !== activeId) {
      haptics.pointerSelect(e);
    } else {
      haptics.pointerTap(e);
    }
    scrubRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      currentId: hit,
      moved: false,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const s = scrubRef.current;
    if (!s || s.pointerId !== e.pointerId) return;
    if (!s.moved && Math.abs(e.clientX - s.startX) > 10) {
      s.moved = true;
      setScrubHoverId(s.currentId);
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // Ignore
      }
    }
    if (!s.moved) return;
    const hit = findItemAtClientX(e.clientX);
    if (hit && hit !== s.currentId) {
      s.currentId = hit;
      setScrubHoverId(hit);
      haptics.scrubTick();
      onSelect(hit);
    }
  };

  const endScrub = (e: React.PointerEvent<HTMLDivElement>, commit: boolean) => {
    const s = scrubRef.current;
    if (!s || s.pointerId !== e.pointerId) return;
    const wasMoved = s.moved;
    const target = s.currentId;
    scrubRef.current = null;
    setScrubHoverId(null);
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // Ignore
    }
    if (wasMoved && commit) {
      suppressClickUntilRef.current = performance.now() + 140;
      onSelect(target);
    }
  };

  const displayActive = scrubHoverId ?? activeId;
  const isTrack = variant === 'track';
  const applyScrollMask = !isTrack && scrollMask && items.length > 4;

  return (
    <div
      ref={containerRef}
      role="tablist"
      aria-label={ariaLabel}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={(e) => endScrub(e, true)}
      onPointerCancel={(e) => endScrub(e, false)}
      className={cn(
        isTrack
          ? 'relative grid rounded-full ios-glass-regular p-1 select-none'
          : 'flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5 px-0.5 select-none',
        applyScrollMask && 'ios-pill-scroll-mask',
        className
      )}
    >
      {items.map((item) => {
        const active = displayActive === item.id;
        return (
          <motion.button
            key={item.id}
            ref={(el) => {
              itemRefs.current[item.id] = el;
            }}
            type="button"
            role="tab"
            aria-selected={active}
            whileTap={prefersReducedMotion ? undefined : { scale: 0.965 }}
            transition={IOS26_SPRING}
            onClick={(e) => {
              if (performance.now() < suppressClickUntilRef.current) return;
              haptics.clickFallbackSelect(e.detail);
              onSelect(item.id);
            }}
            className={cn(
              isTrack
                ? 'relative min-h-[40px] px-2.5 sm:px-3 rounded-full text-[11px] sm:text-xs font-semibold whitespace-nowrap transition-colors will-change-transform'
                : 'relative min-h-[36px] px-2.5 sm:px-3.5 rounded-full text-[11px] sm:text-xs font-semibold whitespace-nowrap shrink-0 transition-colors will-change-transform',
              active
                ? isTrack
                  ? 'text-[var(--ink)]'
                  : 'text-[var(--brand-fg)]'
                : isTrack
                  ? 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
                  : 'ios-glass-regular text-[var(--ink-muted)] hover:text-[var(--ink)]'
            )}
          >
            {active && (
              <motion.span
                layoutId={prefersReducedMotion ? undefined : layoutId}
                animate={
                  prefersReducedMotion
                    ? undefined
                    : scrubHoverId
                      ? { scaleX: 1.04, scaleY: 1.03 }
                      : { scaleX: 1, scaleY: 1 }
                }
                transition={IOS26_SPRING}
                className={cn(
                  'absolute inset-0 rounded-full will-change-transform',
                  isTrack ? 'ios-glass-thick ios-active-tab-glass' : 'bg-[var(--brand)] shadow-xs'
                )}
              />
            )}
            <span className="relative z-10">{item.label}</span>
          </motion.button>
        );
      })}
    </div>
  );
}

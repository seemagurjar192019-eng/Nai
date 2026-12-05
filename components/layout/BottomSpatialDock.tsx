'use client';

import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { motion, useMotionValue, useReducedMotion, useSpring } from 'framer-motion';
import {
  Activity,
  Briefcase,
  Home,
  NotebookPen,
  Percent,
  Receipt,
  Settings,
  Store,
  Users,
} from 'lucide-react';
import { haptics } from '@/utils/haptics';
import { IOS26_SPRING } from '@/src/components/LiquidGlassSystem';
import {
  DOCK_DROPLET_BASE_WIDTH,
  computeDropletTransform,
} from '@/lib/motion-physics';
import { MunimVoiceOrb } from '../voice/MunimVoiceOrb';
import { AnimatedActionIcon } from '../motion/AnimatedActionIcon';
import { getChromeGlideTransition } from '../motion/SpatialMotionEngine';
import { getAppCopy } from '@/lib/i18n';
import type { PersonaCapabilities } from '@/lib/persona';
import type { LanguageCode } from '@/lib/types';

export type DockDestination = 'home' | 'interest' | 'labour' | 'bills' | 'overdue' | 'settings';

export interface BottomSpatialDockProps {
  activeDestination: DockDestination;
  voiceModalOpen: boolean;
  isDockVisible?: boolean;
  isScrollVisible?: boolean;
  capabilities: PersonaCapabilities;
  language?: LanguageCode;
  onSelectHome: () => void;
  onSelectBills: () => void;
  onOpenVoice: () => void;
  onSelectOverdue: () => void;
  onSelectSettings: () => void;
}

interface SlotRect {
  left: number;
  width: number;
  center: number;
}

/**
 * Authentic Apple iOS 26 3-Layer Liquid Glass Tab Bar + Hold & Horizontal Scrub Lens:
 * - Layer 1: Translucent Frosted Glass Track (`.ios-glass-thick` + `.ios-liquid-dock`, `z-30`, `touch-action: none`)
 * - Layer 2: Floating Liquid Glass Magnifying Droplet (`pointer-events: none`, spring stiffness 420 / damping 30)
 * - Layer 3: Interactive Hold + Horizontal Scrub Gesture Engine with 6ms haptic ticks & icon magnification
 */
export const BottomSpatialDock: React.FC<BottomSpatialDockProps> = ({
  activeDestination,
  voiceModalOpen,
  isDockVisible = true,
  isScrollVisible = true,
  capabilities,
  language = 'en',
  onSelectHome,
  onSelectBills,
  onOpenVoice,
  onSelectOverdue,
  onSelectSettings,
}) => {
  const prefersReducedMotion = useReducedMotion();
  const copy = getAppCopy(language);
  const BillsIcon = capabilities.showGstBills ? Receipt : Activity;
  const OverdueIcon = capabilities.showGstBills ? Users : NotebookPen;
  const effectiveDockVisible = isDockVisible || voiceModalOpen;
  const effectiveScrollVisible = isScrollVisible || voiceModalOpen;

  const midSlotId: DockDestination =
    capabilities.focus === 'personal'
      ? 'interest'
      : capabilities.focus === 'mandi'
        ? 'labour'
        : 'bills';

  const activeSlotIndex = useMemo(() => {
    if (activeDestination === 'home') return 0;
    if (activeDestination === midSlotId) return 1;
    if (activeDestination === 'overdue') return 3;
    if (activeDestination === 'settings') return 4;
    return 0;
  }, [activeDestination, midSlotId]);

  const navRef = useRef<HTMLElement | null>(null);
  const slotRefs = useRef<Array<HTMLElement | null>>([null, null, null, null, null]);
  const slotRectsRef = useRef<SlotRect[]>([]);
  const suppressClickUntilRef = useRef<number>(0);

  const scrubSessionRef = useRef<{
    pointerId: number;
    startX: number;
    currentSlot: number;
    moved: boolean;
  } | null>(null);

  const [scrubIndex, setScrubIndex] = useState<number | null>(null);
  const [hasMeasured, setHasMeasured] = useState(false);

  const rawDropletX = useMotionValue(0);
  const rawDropletScaleX = useMotionValue(0.68);
  const rawDropletScaleY = useMotionValue(1);
  const dropletX = useSpring(rawDropletX, IOS26_SPRING);
  const dropletScaleX = useSpring(rawDropletScaleX, IOS26_SPRING);
  const dropletScaleY = useSpring(rawDropletScaleY, IOS26_SPRING);

  const measureSlots = useCallback(() => {
    const navEl = navRef.current;
    if (!navEl) return;
    const navRect = navEl.getBoundingClientRect();
    if (navRect.width <= 0) return;

    const nextRects: SlotRect[] = [];
    for (let i = 0; i < 5; i += 1) {
      const el = slotRefs.current[i];
      if (!el) continue;
      const r = el.getBoundingClientRect();
      nextRects[i] = {
        left: r.left - navRect.left,
        width: r.width,
        center: r.left - navRect.left + r.width / 2,
      };
    }
    if (nextRects.length === 5 && nextRects.every(Boolean)) {
      slotRectsRef.current = nextRects;
      setHasMeasured(true);
    }
  }, []);

  useLayoutEffect(() => {
    if (!effectiveDockVisible) return;
    const rafId = requestAnimationFrame(() => measureSlots());
    const navEl = navRef.current;
    if (!navEl || typeof ResizeObserver === 'undefined') {
      return () => cancelAnimationFrame(rafId);
    }
    const ro = new ResizeObserver(() => measureSlots());
    ro.observe(navEl);
    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, [effectiveDockVisible, measureSlots, capabilities.focus, language]);

  useEffect(() => {
    if (!effectiveDockVisible || scrubIndex !== null) return;
    const rects = slotRectsRef.current;
    const navW = navRef.current?.getBoundingClientRect().width ?? 360;
    const next = computeDropletTransform({
      slot: rects[activeSlotIndex],
      navWidth: navW,
      isScrubbing: false,
    });
    if (!rects[activeSlotIndex]) return;
    rawDropletX.set(next.x);
    rawDropletScaleX.set(next.scaleX);
    rawDropletScaleY.set(next.scaleY);
  }, [
    activeSlotIndex,
    effectiveDockVisible,
    hasMeasured,
    scrubIndex,
    rawDropletX,
    rawDropletScaleX,
    rawDropletScaleY,
  ]);

  const findSlotIndexAtClientX = useCallback((clientX: number): number => {
    const navEl = navRef.current;
    const rects = slotRectsRef.current;
    if (!navEl || rects.length < 5) return activeSlotIndex;
    const navRect = navEl.getBoundingClientRect();
    const relX = clientX - navRect.left;

    for (let i = 0; i < 5; i += 1) {
      const r = rects[i];
      if (relX >= r.left && relX <= r.left + r.width) {
        return i;
      }
    }

    let bestIdx = 0;
    let bestDist = Number.POSITIVE_INFINITY;
    for (let i = 0; i < 5; i += 1) {
      const d = Math.abs(relX - rects[i].center);
      if (d < bestDist) {
        bestDist = d;
        bestIdx = i;
      }
    }
    return bestIdx;
  }, [activeSlotIndex]);

  const activateSlot = useCallback(
    (idx: number) => {
      if (idx === 0) {
        haptics.select();
        onSelectHome();
      } else if (idx === 1) {
        haptics.select();
        onSelectBills();
      } else if (idx === 2) {
        haptics.orbTap();
        onOpenVoice();
      } else if (idx === 3) {
        haptics.select();
        onSelectOverdue();
      } else if (idx === 4) {
        haptics.select();
        onSelectSettings();
      }
    },
    [onSelectHome, onSelectBills, onOpenVoice, onSelectOverdue, onSelectSettings]
  );

  const handleNavPointerDown = (e: React.PointerEvent<HTMLElement>) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    measureSlots();
    const rects = slotRectsRef.current;
    const navRect = navRef.current?.getBoundingClientRect();
    if (rects.length < 5 || !navRect) return;

    const hitIdx = findSlotIndexAtClientX(e.clientX);
    scrubSessionRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      currentSlot: hitIdx,
      moved: false,
    };
    setScrubIndex(hitIdx);

    // 0ms tactile feedback synchronously on pointerdown
    if (hitIdx === 2) {
      haptics.orbTap();
    } else if (hitIdx !== activeSlotIndex) {
      haptics.pointerSelect(e);
    } else {
      haptics.pointerTap(e);
    }

    const next = computeDropletTransform({
      slot: rects[hitIdx],
      navWidth: navRect.width,
      isScrubbing: hitIdx !== 2,
    });
    rawDropletX.set(next.x);
    rawDropletScaleX.set(next.scaleX);
    rawDropletScaleY.set(next.scaleY);

    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore environments without pointer capture
    }
  };

  const handleNavPointerMove = (e: React.PointerEvent<HTMLElement>) => {
    const session = scrubSessionRef.current;
    if (!session || session.pointerId !== e.pointerId) return;
    const navEl = navRef.current;
    const rects = slotRectsRef.current;
    if (!navEl || rects.length < 5) return;

    if (Math.abs(e.clientX - session.startX) > 4) {
      session.moved = true;
    }

    const navRect = navEl.getBoundingClientRect();
    const relX = e.clientX - navRect.left;
    const hitIdx = findSlotIndexAtClientX(e.clientX);

    const next = computeDropletTransform({
      slot: rects[hitIdx],
      navWidth: navRect.width,
      pointerRelX: session.moved ? relX : undefined,
      isScrubbing: true,
    });
    rawDropletX.set(next.x);
    rawDropletScaleX.set(next.scaleX);
    rawDropletScaleY.set(next.scaleY);

    if (hitIdx !== session.currentSlot) {
      session.currentSlot = hitIdx;
      setScrubIndex(hitIdx);
      haptics.scrubTick();
    }
  };

  const handleNavPointerUp = (e: React.PointerEvent<HTMLElement>) => {
    const session = scrubSessionRef.current;
    if (!session || session.pointerId !== e.pointerId) return;
    scrubSessionRef.current = null;

    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // Ignore release issues
    }

    const finalIdx = findSlotIndexAtClientX(e.clientX);
    const rects = slotRectsRef.current;
    const navW = navRef.current?.getBoundingClientRect().width ?? 360;
    if (rects[finalIdx] && finalIdx !== 2) {
      const next = computeDropletTransform({
        slot: rects[finalIdx],
        navWidth: navW,
        isScrubbing: false,
      });
      rawDropletX.set(next.x);
      rawDropletScaleX.set(next.scaleX);
      rawDropletScaleY.set(next.scaleY);
    }

    setScrubIndex(null);
    suppressClickUntilRef.current = performance.now() + 140;
    activateSlot(finalIdx);
  };

  const handleNavPointerCancel = (e: React.PointerEvent<HTMLElement>) => {
    const session = scrubSessionRef.current;
    if (!session || session.pointerId !== e.pointerId) return;
    scrubSessionRef.current = null;
    setScrubIndex(null);
    const rects = slotRectsRef.current;
    const navW = navRef.current?.getBoundingClientRect().width ?? 360;
    if (rects[activeSlotIndex]) {
      const next = computeDropletTransform({
        slot: rects[activeSlotIndex],
        navWidth: navW,
        isScrubbing: false,
      });
      rawDropletX.set(next.x);
      rawDropletScaleX.set(next.scaleX);
      rawDropletScaleY.set(next.scaleY);
    }
  };

  // Immediately hide/unmount whenever keyboard is open or search mode is active
  if (!effectiveDockVisible) {
    return null;
  }

  const renderDockButton = (params: {
    slotIdx: number;
    id: DockDestination;
    label: string;
    icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
    variant: 'pop' | 'gear' | 'bounce' | 'tilt';
    onClick: () => void;
  }) => {
    const active = activeDestination === params.id;
    const isScrubHovered = scrubIndex === params.slotIdx;
    const highlighted = scrubIndex !== null ? isScrubHovered : active;

    return (
      <motion.button
        key={params.id}
        ref={(el) => {
          slotRefs.current[params.slotIdx] = el;
        }}
        type="button"
        aria-current={active ? 'page' : undefined}
        whileTap={prefersReducedMotion ? undefined : { scale: 0.965 }}
        transition={IOS26_SPRING}
        onClick={(e) => {
          if (performance.now() < suppressClickUntilRef.current) return;
          haptics.clickFallbackSelect(e.detail);
          params.onClick();
        }}
        className={`relative z-10 flex-1 min-w-0 min-h-[48px] py-1 rounded-full flex flex-col items-center justify-center gap-1 px-0.5 sm:px-1 text-[10.5px] sm:text-[11px] whitespace-nowrap transition-colors will-change-transform ${
          highlighted
            ? 'font-semibold text-[var(--ink)]'
            : 'font-medium text-[var(--ink-muted)] hover:text-[var(--ink)]'
        }`}
      >
        <AnimatedActionIcon
          icon={params.icon}
          active={active}
          scrubbed={isScrubHovered}
          variant={params.variant}
          className="w-[18px] h-[18px] sm:w-[19px] sm:h-[19px] shrink-0"
          strokeWidth={1.6}
        />
        <span className="relative z-10 leading-none truncate max-w-full tracking-tight">
          {params.label}
        </span>
      </motion.button>
    );
  };

  const showFloatingDroplet = hasMeasured && scrubIndex !== 2;

  return (
    <motion.footer
      initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
      animate={
        prefersReducedMotion
          ? { opacity: effectiveScrollVisible ? 1 : 0, y: 0 }
          : { opacity: effectiveScrollVisible ? 1 : 0, y: effectiveScrollVisible ? 0 : 124 }
      }
      transition={getChromeGlideTransition(effectiveScrollVisible)}
      className="no-print absolute bottom-0 inset-x-0 z-30 w-full flex justify-center pt-5 pb-[max(8px,var(--safe-bottom))] bg-gradient-to-t from-[var(--app-bg)]/85 via-[var(--app-bg)]/35 to-transparent pointer-events-none will-change-transform"
    >
      {/* Layer 1: Translucent Frosted Glass Track (touch-action: none) */}
      <nav
        ref={navRef}
        aria-label="Primary navigation"
        aria-hidden={!effectiveScrollVisible}
        onPointerDown={handleNavPointerDown}
        onPointerMove={handleNavPointerMove}
        onPointerUp={handleNavPointerUp}
        onPointerCancel={handleNavPointerCancel}
        className={`${
          effectiveScrollVisible ? 'pointer-events-auto' : 'pointer-events-none'
        } relative w-[calc(100%-20px)] max-w-[420px] mx-auto mb-1 ios-glass-thick ios-liquid-dock ios-liquid-lens-refraction rounded-full px-1.5 sm:px-2 py-2 flex items-center justify-between gap-0.5 sm:gap-1 touch-none select-none`}
      >
        {/* Layer 2: Pure GPU Floating Liquid Glass Magnifying Droplet (zero width animation) */}
        {showFloatingDroplet && (
          <motion.div
            aria-hidden="true"
            style={{
              width: DOCK_DROPLET_BASE_WIDTH,
              x: dropletX,
              scaleX: dropletScaleX,
              scaleY: dropletScaleY,
            }}
            className="pointer-events-none absolute top-1.5 bottom-1.5 left-0 rounded-full ios-active-tab-glass z-[2] will-change-transform origin-center"
          />
        )}

        {renderDockButton({
          slotIdx: 0,
          id: 'home',
          label: copy.home,
          icon: Home,
          variant: 'bounce',
          onClick: onSelectHome,
        })}
        {capabilities.focus === 'personal'
          ? renderDockButton({
              slotIdx: 1,
              id: 'interest',
              label: copy.interest,
              icon: Percent,
              variant: 'tilt',
              onClick: onSelectBills,
            })
          : capabilities.focus === 'mandi'
            ? renderDockButton({
                slotIdx: 1,
                id: 'labour',
                label: copy.labour,
                icon: Briefcase,
                variant: 'bounce',
                onClick: onSelectBills,
              })
            : renderDockButton({
                slotIdx: 1,
                id: 'bills',
                label: copy.bills,
                icon: BillsIcon,
                variant: 'pop',
                onClick: onSelectBills,
              })}

        {/* Centered Elevated Voice Munim Orb (Slot 2) */}
        <div
          ref={(el) => {
            slotRefs.current[2] = el;
          }}
          className="flex items-center justify-center -mt-4 px-1 relative z-20 shrink-0"
        >
          <MunimVoiceOrb
            size="dock"
            listening={voiceModalOpen}
            magnified={scrubIndex === 2}
            onClick={() => {
              if (performance.now() < suppressClickUntilRef.current) return;
              onOpenVoice();
            }}
            ariaLabel={copy.speak}
          />
        </div>

        {renderDockButton({
          slotIdx: 3,
          id: 'overdue',
          label: capabilities.focus === 'mandi' ? copy.dealers : copy.contacts,
          icon: capabilities.focus === 'mandi' ? Store : OverdueIcon,
          variant: 'pop',
          onClick: onSelectOverdue,
        })}
        {renderDockButton({
          slotIdx: 4,
          id: 'settings',
          label: copy.settings,
          icon: Settings,
          variant: 'gear',
          onClick: onSelectSettings,
        })}
      </nav>
    </motion.footer>
  );
};

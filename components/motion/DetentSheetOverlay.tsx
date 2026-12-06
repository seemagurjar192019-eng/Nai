'use client';

import React, { useEffect, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import {
  AnimatePresence,
  motion,
  useDragControls,
  useMotionValue,
  useReducedMotion,
  useTransform,
} from 'framer-motion';
import { Maximize2, Minimize2, X } from 'lucide-react';
import { useNativeViewport } from '@/hooks/useNativeViewport';
import { haptics } from '@/utils/haptics';
import {
  computeSheetDragRatio,
  shouldDismissSheetDrag,
} from '@/lib/motion-physics';
import {
  setSheetDragProgress,
  useModalDepthRegistration,
} from '@/src/components/LiquidGlassSystem';
import { APPLE_EASE, SNAPPY_SPRING, SPATIAL_SPRING } from './SpatialMotionEngine';

export type SheetDetent = 'peek' | 'full';

export interface DetentSheetOverlayProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  initialDetent?: SheetDetent;
  allowDetentToggle?: boolean;
  maxWidthClass?: string;
  footer?: React.ReactNode;
  children: React.ReactNode;
}

const emptySubscribe = () => () => {};

export const DetentSheetOverlay: React.FC<DetentSheetOverlayProps> = ({
  open,
  onClose,
  title,
  subtitle,
  initialDetent = 'peek',
  allowDetentToggle = true,
  maxWidthClass = 'max-w-[460px]',
  footer,
  children,
}) => {
  const isClient = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );
  const prefersReducedMotion = useReducedMotion();
  const { isKeyboardOpen, viewportHeight, safeTop, safeBottom } = useNativeViewport();
  const dragControls = useDragControls();
  const [manualDetent, setManualDetent] = useState<SheetDetent | null>(null);
  const dragY = useMotionValue(0);
  const backdropFade = useTransform(dragY, [0, 260], [1, 0.25]);

  useModalDepthRegistration(open);

  const detent = manualDetent ?? initialDetent;

  const handleClose = React.useCallback(() => {
    setSheetDragProgress(0);
    setManualDetent(null);
    onClose();
  }, [onClose]);

  useEffect(() => {
    if (!open) return;
    dragY.set(0);
    setSheetDragProgress(0);

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        handleClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
      setSheetDragProgress(0);
    };
  }, [open, dragY, handleClose]);

  if (!isClient || typeof document === 'undefined') {
    return null;
  }

  // Never lock to rigid full height while soft keyboard is open so short/medium forms stay compact and scroll smoothly
  const sheetHeightClass = isKeyboardOpen
    ? 'h-auto max-h-[92dvh]'
    : allowDetentToggle
      ? detent === 'full'
        ? 'max-h-[90dvh]'
        : 'max-h-[82dvh]'
      : 'max-h-[88dvh]';

  const keyboardAwareStyle =
    isKeyboardOpen && viewportHeight
      ? {
          maxHeight: `${Math.max(240, viewportHeight - Math.max(0, safeTop) - 10)}px`,
        }
      : undefined;

  const closedFooterBottomPad = Math.max(24, safeBottom + 16);

  return createPortal(
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            key="ios27-detent-scrim"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, transition: { duration: 0.16, ease: APPLE_EASE } }}
            style={prefersReducedMotion ? undefined : { opacity: backdropFade }}
            onClick={handleClose}
            className="fixed inset-0 z-40 ios-glass-scrim select-none"
          />

          <div
            key="ios27-detent-container"
            style={
              isKeyboardOpen && viewportHeight
                ? { height: `${viewportHeight}px`, bottom: 'auto' }
                : undefined
            }
            className="fixed inset-0 z-50 pointer-events-none flex items-end justify-center p-0 sm:p-4 sm:items-center select-none"
          >
            <motion.section
              role="dialog"
              aria-modal="true"
              aria-label={title}
              initial={prefersReducedMotion ? { opacity: 0 } : { y: '100%', opacity: 0.9 }}
              animate={prefersReducedMotion ? { opacity: 1 } : { y: 0, opacity: 1 }}
              exit={
                prefersReducedMotion
                  ? { opacity: 0 }
                  : { y: '100%', opacity: 0.85, transition: { duration: 0.2, ease: APPLE_EASE } }
              }
              transition={SPATIAL_SPRING}
              drag={prefersReducedMotion || isKeyboardOpen ? false : 'y'}
              dragControls={dragControls}
              dragListener={false}
              dragConstraints={{ top: 0, bottom: 0 }}
              dragElastic={{ top: 0.12, bottom: 0.44 }}
              onDrag={(_, info) => {
                const offset = Math.max(0, info.offset.y);
                dragY.set(offset);
                setSheetDragProgress(computeSheetDragRatio(offset));
              }}
              onDragEnd={(_, info) => {
                dragY.set(0);
                setSheetDragProgress(0);
                if (isKeyboardOpen) return;
                if (shouldDismissSheetDrag({ offsetY: info.offset.y, velocityY: info.velocity.y })) {
                  haptics.swipe();
                  handleClose();
                } else if (info.offset.y < -65 || info.velocity.y < -360) {
                  if (allowDetentToggle && detent !== 'full') {
                    haptics.tap();
                    setManualDetent('full');
                  }
                } else if (info.offset.y > 55 && detent === 'full' && allowDetentToggle) {
                  haptics.tap();
                  setManualDetent('peek');
                }
              }}
              onClick={(e) => e.stopPropagation()}
              style={keyboardAwareStyle}
              className={`pointer-events-auto w-full ${maxWidthClass} ${sheetHeightClass} rounded-t-[32px] sm:rounded-[32px] ios-glass-sheet flex flex-col overflow-hidden will-change-transform touch-auto select-auto`}
            >
              <div
                onPointerDown={(e) => dragControls.start(e)}
                className="pt-2.5 pb-1 flex justify-center cursor-grab active:cursor-grabbing touch-none shrink-0"
              >
                <span className="w-10 h-1.5 rounded-full bg-[var(--ink-muted)]/35" />
              </div>

              <div
                onPointerDown={(e) => {
                  if ((e.target as HTMLElement).closest('button, input, a')) return;
                  dragControls.start(e);
                }}
                className="px-5 pt-1 pb-3 flex items-center justify-between gap-3 border-b border-[var(--glass-border)] shrink-0 touch-none"
              >
                <div className="min-w-0">
                  <h3 className="font-display text-base font-extrabold text-[var(--ink)] truncate">
                    {title}
                  </h3>
                  {subtitle && (
                    <p className="text-[11px] font-semibold text-[var(--ink-muted)] truncate">
                      {subtitle}
                    </p>
                  )}
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {allowDetentToggle && !isKeyboardOpen && (
                    <motion.button
                      whileTap={{ scale: 0.965 }}
                      transition={SNAPPY_SPRING}
                      type="button"
                      onPointerDown={(e) => haptics.pointerTap(e)}
                      onClick={(e) => {
                        haptics.clickFallbackTap(e.detail);
                        setManualDetent(detent === 'full' ? 'peek' : 'full');
                      }}
                      aria-label={detent === 'full' ? 'Compact sheet size' : 'Expand sheet'}
                      className="w-10 h-10 rounded-full ios-liquid-glass-clear text-[var(--ink-muted)] hover:text-[var(--ink)] flex items-center justify-center transition"
                    >
                      {detent === 'full' ? (
                        <Minimize2 className="w-4 h-4" strokeWidth={1.6} />
                      ) : (
                        <Maximize2 className="w-4 h-4" strokeWidth={1.6} />
                      )}
                    </motion.button>
                  )}
                  <motion.button
                    whileTap={{ scale: 0.965 }}
                    transition={SNAPPY_SPRING}
                    type="button"
                    onPointerDown={(e) => haptics.pointerTap(e)}
                    onClick={(e) => {
                      haptics.clickFallbackTap(e.detail);
                      handleClose();
                    }}
                    aria-label={`Close ${title}`}
                    className="w-10 h-10 rounded-full ios-liquid-glass-clear text-[var(--ink-muted)] hover:text-[var(--ink)] flex items-center justify-center transition"
                  >
                    <X className="w-4 h-4" strokeWidth={1.6} />
                  </motion.button>
                </div>
              </div>

              <div
                style={
                  !footer
                    ? {
                        paddingBottom: isKeyboardOpen
                          ? '18px'
                          : `${closedFooterBottomPad + 8}px`,
                      }
                    : undefined
                }
                className="flex-1 min-h-0 overflow-y-auto ios-bounce-scroll no-scrollbar px-5 pt-3.5 pb-6 scroll-pb-24"
              >
                {children}
              </div>

              {footer && (
                <div
                  style={{
                    paddingBottom: isKeyboardOpen ? '12px' : `${closedFooterBottomPad}px`,
                  }}
                  className="shrink-0 px-5 pt-3 border-t border-[var(--glass-border)] bg-[var(--surface)]/85 backdrop-blur-xl"
                >
                  {footer}
                </div>
              )}
            </motion.section>
          </div>
        </>
      )}
    </AnimatePresence>,
    document.body
  );
};

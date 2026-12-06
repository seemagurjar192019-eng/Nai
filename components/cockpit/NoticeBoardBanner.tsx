'use client';

import React from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { ArrowRight, Info, X } from 'lucide-react';
import { formatINRCompact } from '@/lib/i18n';
import type { LanguageCode } from '@/lib/types';
import { haptics } from '@/utils/haptics';
import { APPLE_EASE, SNAPPY_SPRING } from '../motion/SpatialMotionEngine';

export interface NoticeBoardBannerProps {
  partyCount: number;
  overdueCount: number;
  overdueTotal: number;
  todayInflow: number;
  todayOutflow: number;
  isPersonalMode: boolean;
  language?: LanguageCode;
  dismissedKey: string | null;
  backupNeeded?: boolean;
  isOffline?: boolean;
  pendingSyncCount?: number;
  onDismiss: (key: string) => void;
  onReviewOverdue: () => void;
  onListenSummary: () => void;
  onOpenVoice: () => void;
  onExportBackup?: () => void;
}

/**
 * Compact Notice Strip rendered inside active ledger feeds.
 */
export const NoticeBoardBanner: React.FC<NoticeBoardBannerProps> = ({
  partyCount,
  overdueCount,
  overdueTotal,
  todayInflow,
  todayOutflow,
  isPersonalMode,
  language = 'en',
  dismissedKey,
  backupNeeded = false,
  isOffline = false,
  pendingSyncCount = 0,
  onDismiss,
  onReviewOverdue,
  onListenSummary,
  onOpenVoice,
  onExportBackup,
}) => {
  const isHi = language === 'hi';
  const prefersReducedMotion = useReducedMotion();

  let noticeKey = 'voice-tip';
  let title = isHi ? 'बोलकर एंट्री' : 'Voice Entry';
  let body = isHi
    ? isPersonalMode
      ? 'बोलें "रोहन को 500 दिए"।'
      : 'बोलें "शर्मा 500 उधार" या पर्ची स्कैन करें।'
    : isPersonalMode
      ? 'Speak "Paid Rohan 500" to log.'
      : 'Speak "Sharma credit 500" or scan a bill.';
  let actionLabel: string | null = isHi ? 'बोलें' : 'Try Voice';
  let onAction: (() => void) | null = onOpenVoice;

  if (overdueCount > 0) {
    noticeKey = `overdue-${overdueCount}-${Math.round(overdueTotal)}`;
    title = isHi
      ? `${overdueCount} पार्टियां आज बकाया`
      : `${overdueCount} ${overdueCount === 1 ? 'party' : 'parties'} due today`;
    body = isHi
      ? `${formatINRCompact(overdueTotal)} वसूली बाकी।`
      : `${formatINRCompact(overdueTotal)} pending collection.`;
    actionLabel = isHi ? 'देखें' : 'Review';
    onAction = onReviewOverdue;
  } else if (backupNeeded && onExportBackup) {
    noticeKey = 'weekly-backup-nudge';
    title = isHi ? 'खाता बैकअप' : 'Backup Ledger';
    body = isHi
      ? 'अपने फोन में खाते की एक कॉपी सेव करें।'
      : 'Save a free copy of your ledger to this phone.';
    actionLabel = isHi ? 'बैकअप लें' : 'Export JSON';
    onAction = onExportBackup;
  } else if (isOffline && pendingSyncCount > 0) {
    noticeKey = `offline-queue-${pendingSyncCount}`;
    title = isHi ? 'ऑफलाइन मोड' : 'Offline Mode';
    body = isHi
      ? `${pendingSyncCount} एंट्री फोन में सेव · ऑनलाइन होने पर सिंक होंगी।`
      : `${pendingSyncCount} ${pendingSyncCount === 1 ? 'entry' : 'entries'} saved locally · Syncs when online.`;
    actionLabel = null;
    onAction = null;
  } else if (partyCount > 0 && (todayInflow > 0 || todayOutflow > 0)) {
    noticeKey = `today-${Math.round(todayInflow)}-${Math.round(todayOutflow)}`;
    title = isHi ? 'आज का लेन-देन' : "Today's Counter";
    body = isHi
      ? `आज आया ${formatINRCompact(todayInflow)} · गया ${formatINRCompact(todayOutflow)}।`
      : `In ${formatINRCompact(todayInflow)} · Out ${formatINRCompact(todayOutflow)} today.`;
    actionLabel = isHi ? 'सुनें' : 'Listen';
    onAction = onListenSummary;
  }

  const isVisible = dismissedKey !== noticeKey;

  return (
    <AnimatePresence initial={false}>
      {isVisible && (
        <motion.aside
          key={noticeKey}
          aria-label={isHi ? 'सूचना पट्टी' : 'Notice Board'}
          initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 4 }}
          animate={prefersReducedMotion ? { opacity: 1 } : { opacity: 1, y: 0 }}
          exit={
            prefersReducedMotion
              ? { opacity: 0 }
              : { opacity: 0, y: -4, transition: { duration: 0.14, ease: APPLE_EASE } }
          }
          transition={SNAPPY_SPRING}
          className="ios-liquid-glass-regular notice-board-surface rounded-[20px] px-3.5 py-2.5 flex items-center justify-between gap-2.5"
        >
          <div className="flex items-center gap-2.5 min-w-0 flex-1">
            <span
              aria-hidden="true"
              className="w-7 h-7 rounded-full bg-[var(--notice-icon)]/12 text-[var(--notice-icon)] flex items-center justify-center shrink-0"
            >
              <Info className="w-3.5 h-3.5" strokeWidth={1.6} />
            </span>

            <div className="min-w-0 flex-1">
              <p className="text-[12.5px] leading-snug text-[var(--ink-muted)] font-tabular">
                <span className="font-semibold text-[var(--ink)]">{title}</span>
                <span aria-hidden="true"> · </span>
                <span>{body}</span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            {actionLabel && onAction && (
              <button
                type="button"
                onClick={() => {
                  haptics.tap();
                  onAction?.();
                }}
                className="min-h-[36px] px-2.5 rounded-full text-[12px] font-semibold text-[var(--notice-icon)] hover:bg-[var(--notice-icon)]/10 inline-flex items-center gap-1 whitespace-nowrap active:scale-[0.965] transition"
              >
                <span>{actionLabel}</span>
                <ArrowRight className="w-3 h-3" strokeWidth={1.6} />
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                haptics.tap();
                onDismiss(noticeKey);
              }}
              aria-label={isHi ? 'सूचना हटाएं' : 'Dismiss notice'}
              className="w-8 h-8 rounded-full text-[var(--ink-muted)] hover:text-[var(--ink)] hover:bg-[var(--ink)]/5 flex items-center justify-center shrink-0 active:scale-[0.965] transition-colors"
            >
              <X className="w-3.5 h-3.5" strokeWidth={1.6} />
            </button>
          </div>
        </motion.aside>
      )}
    </AnimatePresence>
  );
};

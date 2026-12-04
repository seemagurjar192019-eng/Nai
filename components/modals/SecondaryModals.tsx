'use client';

import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertTriangle,
  Check,
  Package,
  Plus,
  SlidersHorizontal,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useBackStack } from '@/hooks/useBackStack';
import {
  buildDailyMunimScript,
  formatINR,
  getAppCopy,
  speakHinglish,
  stopSpeaking,
} from '@/lib/i18n';
import { ProfileAvatar } from '../motion/ProfileAvatar';
import {
  resolveWorkspaceDisplayName,
  type PersonaCategoryId,
} from '@/lib/persona';
import type { Business, LanguageCode } from '@/lib/types';
import { haptics } from '@/utils/haptics';
import {
  computeSheetDragRatio,
  shouldDismissSheetDrag,
} from '@/lib/motion-physics';
import {
  IOS26_SPRING,
  setSheetDragProgress,
  useModalDepthRegistration,
} from '@/src/components/LiquidGlassSystem';

export interface SecondaryModalsProps {
  // Business / Profile Switcher
  bizSwitcherOpen: boolean;
  onCloseBizSwitcher: () => void;
  activeBusinesses: Business[];
  currentBusiness: Business;
  onSwitchBusiness: (id: string) => void;
  newBizName: string;
  onChangeNewBizName: (val: string) => void;
  creatingBiz: boolean;
  onCreateExtraBusiness: () => void;
  focusBadge: string;
  activeFocus?: PersonaCategoryId;
  onOpenBusinessModes: () => void;

  // Daily Summary
  dailySummaryOpen: boolean;
  onCloseDailySummary: () => void;
  dailyStats: {
    todayKey: string;
    givenToday: number;
    receivedToday: number;
    overdueCount: number;
    lowStockCount: number;
  };
  cashDrawerBalance: number;
  language: LanguageCode;
  onNavigateCollection: () => void;
  onNavigateStock: () => void;
}

export const SecondaryModals: React.FC<SecondaryModalsProps> = ({
  bizSwitcherOpen,
  onCloseBizSwitcher,
  activeBusinesses,
  currentBusiness,
  onSwitchBusiness,
  newBizName,
  onChangeNewBizName,
  creatingBiz,
  onCreateExtraBusiness,
  focusBadge,
  activeFocus,
  onOpenBusinessModes,
  dailySummaryOpen,
  onCloseDailySummary,
  dailyStats,
  cashDrawerBalance,
  language,
  onNavigateCollection,
  onNavigateStock,
}) => {
  useBackStack(bizSwitcherOpen, onCloseBizSwitcher);
  useBackStack(dailySummaryOpen, onCloseDailySummary);
  useModalDepthRegistration(bizSwitcherOpen || dailySummaryOpen);

  const isHi = language === 'hi';
  const copy = getAppCopy(language);
  const resolvedFocus: PersonaCategoryId =
    activeFocus ||
    (focusBadge.toLowerCase().includes('agri') ||
    focusBadge.toLowerCase().includes('farming') ||
    focusBadge === copy.agriculture
      ? 'mandi'
      : focusBadge.toLowerCase().includes('wholesale') || focusBadge === copy.wholesale
        ? 'wholesale'
        : focusBadge.toLowerCase().includes('store') || focusBadge === copy.store
          ? 'kirana'
          : 'personal');
  const currentDisplayName = resolveWorkspaceDisplayName(
    currentBusiness.name,
    resolvedFocus,
    language
  );

  const summaryScript = buildDailyMunimScript({
    givenToday: dailyStats.givenToday,
    receivedToday: dailyStats.receivedToday,
    overdueCount: dailyStats.overdueCount,
    lowStockCount: dailyStats.lowStockCount,
    shopName: currentDisplayName,
    language,
  });

  return (
    <>
      {/* Business / Profile Switcher Bottom Sheet */}
      <AnimatePresence>
        {bizSwitcherOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={onCloseBizSwitcher}
              className="fixed inset-0 z-40 ios-glass-scrim select-none"
            />
            <div
              role="dialog"
              aria-modal="true"
              className="fixed inset-0 z-50 pointer-events-none flex items-end justify-center"
            >
              <motion.div
                initial={{ y: '100%' }}
                animate={{ y: 0 }}
                exit={{ y: '100%' }}
                transition={IOS26_SPRING}
                drag="y"
                dragConstraints={{ top: 0, bottom: 0 }}
                dragElastic={{ top: 0.12, bottom: 0.42 }}
                onDrag={(_, info) => {
                  setSheetDragProgress(computeSheetDragRatio(info.offset.y));
                }}
                onDragEnd={(_, info) => {
                  setSheetDragProgress(0);
                  if (shouldDismissSheetDrag({ offsetY: info.offset.y, velocityY: info.velocity.y })) {
                    haptics.swipe();
                    onCloseBizSwitcher();
                  }
                }}
                onClick={(e) => e.stopPropagation()}
                className="pointer-events-auto w-full max-w-[460px] rounded-t-[32px] ios-glass-sheet p-6 space-y-4 pb-safe"
              >
                <div className="w-10 h-1.5 rounded-full bg-[var(--ink-muted)]/35 mx-auto" />
              {(() => {
                const isPersonal =
                  focusBadge.toLowerCase().includes('personal') || focusBadge === copy.personal;
                const isAgri =
                  focusBadge.toLowerCase().includes('agri') ||
                  focusBadge.toLowerCase().includes('farming') ||
                  focusBadge === copy.agriculture;
                const switcherTitle = isHi
                  ? isAgri
                    ? 'फार्म खाते'
                    : 'खाते बदलें'
                  : isPersonal
                    ? 'Personal Profiles'
                    : isAgri
                      ? 'Farm Profiles'
                      : 'Switch Business';
                const createNewLabel = isHi
                  ? isAgri
                    ? 'नया फार्म जोड़ें'
                    : 'नया खाता जोड़ें'
                  : isPersonal
                    ? 'Create New Profile'
                    : isAgri
                      ? 'Create New Farm'
                      : 'Create New Business';
                const createPlaceholder = isHi
                  ? isAgri
                    ? 'उदा. खेत खाता'
                    : 'उदा. घर खाता'
                  : isPersonal
                    ? 'e.g. Family Ledger'
                    : isAgri
                      ? 'e.g. North Acre Farm'
                      : 'e.g. Sharma Wholesale';
                const changeModeLabel = isHi
                  ? `मोड बदलें (${focusBadge})`
                  : isPersonal
                    ? 'Change Mode (Personal)'
                    : isAgri
                      ? 'Change Mode (Agriculture)'
                      : `Change Mode (${focusBadge})`;

                return (
                  <>
                    <div className="flex items-center justify-between">
                      <h3 className="font-display text-lg font-extrabold">{switcherTitle}</h3>
                      <button
                        type="button"
                        onPointerDown={(e) => haptics.pointerTap(e)}
                        onClick={(e) => {
                          haptics.clickFallbackTap(e.detail);
                          onCloseBizSwitcher();
                        }}
                        aria-label={copy.close}
                        className="min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center text-[var(--ink-muted)] hover:bg-[var(--surface-subtle)] active:scale-95 transition"
                      >
                        <X className="w-5 h-5" />
                      </button>
                    </div>

                    <div className="space-y-2 max-h-60 overflow-y-auto no-scrollbar">
                      {activeBusinesses.map((biz) => {
                        const active = biz.id === currentBusiness.id;
                        const bizDisplayName = resolveWorkspaceDisplayName(
                          biz.name,
                          resolvedFocus,
                          language
                        );
                        return (
                          <button
                            key={biz.id}
                            type="button"
                            onPointerDown={(e) => haptics.pointerSelect(e)}
                            onClick={(e) => {
                              haptics.clickFallbackSelect(e.detail);
                              onSwitchBusiness(biz.id);
                            }}
                            className={`w-full min-h-[54px] px-4 rounded-[20px] flex items-center justify-between gap-3 active:scale-95 transition ${
                              active
                                ? 'bg-[var(--brand-tint)] ring-1 ring-[var(--brand-accent)]'
                                : 'bg-[var(--app-bg)] hover:bg-[var(--surface-subtle)]'
                            }`}
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <ProfileAvatar
                                src={biz.logoImage}
                                name={bizDisplayName}
                                sizeClass="w-9 h-9"
                                textClass="text-sm"
                              />
                              <span className="font-bold text-sm truncate">{bizDisplayName}</span>
                            </div>
                            {active && <Check className="w-4 h-4 text-[var(--brand-accent)] shrink-0" />}
                          </button>
                        );
                      })}
                    </div>

                    <div className="pt-2 space-y-2">
                      <p className="text-xs font-bold uppercase text-[var(--ink-muted)]">
                        {createNewLabel}
                      </p>
                      <div className="flex gap-2 min-w-0">
                        <input
                          type="text"
                          value={newBizName}
                          onChange={(e) => onChangeNewBizName(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' && newBizName.trim() && !creatingBiz) {
                              e.preventDefault();
                              haptics.tap();
                              onCreateExtraBusiness();
                            }
                          }}
                          placeholder={createPlaceholder}
                          className="flex-1 min-w-0 min-h-[46px] rounded-2xl bg-[var(--app-bg)] px-3.5 text-sm font-bold outline-none focus:ring-2 focus:ring-[var(--brand-accent)]"
                        />
                        <button
                          type="button"
                          disabled={creatingBiz || !newBizName.trim()}
                          onClick={onCreateExtraBusiness}
                          className="min-h-[46px] px-4 rounded-2xl bg-[var(--brand)] text-[var(--brand-fg)] text-xs font-bold inline-flex items-center gap-1 shrink-0 disabled:opacity-50 active:scale-95 transition"
                        >
                          <Plus className="w-4 h-4" />
                          <span>{isHi ? 'जोड़ें' : 'Create'}</span>
                        </button>
                      </div>
                    </div>

                    <div className="pt-1">
                      <button
                        type="button"
                        onPointerDown={(e) => haptics.pointerTap(e)}
                        onClick={(e) => {
                          haptics.clickFallbackTap(e.detail);
                          onOpenBusinessModes();
                        }}
                        className="w-full min-h-[46px] rounded-2xl bg-[var(--brand-tint)] text-[var(--brand-accent)] text-xs font-extrabold inline-flex items-center justify-center gap-2 active:scale-95 transition"
                      >
                        <SlidersHorizontal className="w-4 h-4" />
                        <span>{changeModeLabel}</span>
                      </button>
                    </div>
                  </>
                );
              })()}
              </motion.div>
            </div>
          </>
        )}
      </AnimatePresence>

      {/* Today's Audio Summary Modal */}
      <AnimatePresence>
        {dailySummaryOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={onCloseDailySummary}
              className="no-print fixed inset-0 z-40 ios-glass-scrim select-none"
            />
            <div
              role="dialog"
              aria-modal="true"
              className="no-print fixed inset-0 z-50 pointer-events-none flex items-end justify-center"
            >
              <motion.div
                initial={{ y: '100%' }}
                animate={{ y: 0 }}
                exit={{ y: '100%' }}
                transition={IOS26_SPRING}
                drag="y"
                dragConstraints={{ top: 0, bottom: 0 }}
                dragElastic={{ top: 0.12, bottom: 0.42 }}
                onDrag={(_, info) => {
                  setSheetDragProgress(computeSheetDragRatio(info.offset.y));
                }}
                onDragEnd={(_, info) => {
                  setSheetDragProgress(0);
                  if (shouldDismissSheetDrag({ offsetY: info.offset.y, velocityY: info.velocity.y })) {
                    haptics.swipe();
                    onCloseDailySummary();
                  }
                }}
                onClick={(e) => e.stopPropagation()}
                className="pointer-events-auto w-full max-w-[460px] rounded-t-[32px] ios-glass-sheet p-6 space-y-4 pb-safe"
              >
                <div className="w-10 h-1.5 rounded-full bg-[var(--ink-muted)]/35 mx-auto" />
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span
                    style={{ background: 'var(--munim-gradient)' }}
                    className="w-11 h-11 rounded-2xl text-white flex items-center justify-center shadow-inner"
                  >
                    <Volume2 className="w-5 h-5" />
                  </span>
                  <div>
                    <h3 className="text-lg font-extrabold text-[var(--ink)]">
                      {isHi ? 'आज का हिसाब' : "Today's Summary"}
                    </h3>
                    <p className="text-xs text-[var(--ink-muted)] font-semibold">
                      {currentDisplayName} · {dailyStats.todayKey}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onPointerDown={(e) => haptics.pointerTap(e)}
                  onClick={(e) => {
                    haptics.clickFallbackTap(e.detail);
                    onCloseDailySummary();
                  }}
                  aria-label={copy.close}
                  className="min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center text-[var(--ink-muted)] hover:bg-[var(--surface-subtle)] active:scale-95 transition"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div className="min-w-0 rounded-[20px] ios-liquid-glass-tinted-udhar p-2.5 sm:p-3 text-center">
                  <p className="text-[11px] font-bold text-[var(--ink-muted)] uppercase truncate">
                    {copy.given}
                  </p>
                  <p className="text-sm sm:text-base font-extrabold text-[var(--credit-red)] font-tabular mt-0.5 truncate">
                    {formatINR(dailyStats.givenToday)}
                  </p>
                </div>
                <div className="min-w-0 rounded-[20px] ios-liquid-glass-tinted-jama p-2.5 sm:p-3 text-center">
                  <p className="text-[11px] font-bold text-[var(--ink-muted)] uppercase truncate">
                    {copy.received}
                  </p>
                  <p className="text-sm sm:text-base font-extrabold text-[var(--debit-green)] font-tabular mt-0.5 truncate">
                    {formatINR(dailyStats.receivedToday)}
                  </p>
                </div>
                <div className="min-w-0 rounded-[20px] ios-liquid-glass-regular p-2.5 sm:p-3 text-center">
                  <p className="text-[11px] font-bold text-[var(--ink-muted)] uppercase truncate">
                    {copy.galla}
                  </p>
                  <p className="text-sm sm:text-base font-extrabold text-[var(--brand-accent)] font-tabular mt-0.5 truncate">
                    {formatINR(cashDrawerBalance)}
                  </p>
                </div>
              </div>

              <div className="rounded-2xl bg-[var(--brand-tint)] p-3.5 text-xs font-semibold text-[var(--ink)] leading-relaxed">
                {summaryScript}
              </div>

              {(dailyStats.overdueCount > 0 || dailyStats.lowStockCount > 0) && (
                <div className="grid grid-cols-2 gap-2">
                  {dailyStats.overdueCount > 0 && (
                    <button
                      type="button"
                      onClick={onNavigateCollection}
                      className="min-h-[44px] rounded-xl bg-[var(--credit-tint)] px-3 text-xs font-extrabold text-[var(--credit-red)] flex items-center justify-center gap-1.5 active:scale-95 transition"
                    >
                      <AlertTriangle className="w-3.5 h-3.5" />
                      <span>
                        {dailyStats.overdueCount} {copy.due}
                      </span>
                    </button>
                  )}
                  {dailyStats.lowStockCount > 0 && (
                    <button
                      type="button"
                      onClick={onNavigateStock}
                      className="min-h-[44px] rounded-xl bg-[var(--alert-tint)] px-3 text-xs font-extrabold text-[var(--alert-amber)] flex items-center justify-center gap-1.5 active:scale-95 transition"
                    >
                      <Package className="w-3.5 h-3.5" />
                      <span>
                        {dailyStats.lowStockCount} {isHi ? 'कम स्टॉक' : 'Low Stock'}
                      </span>
                    </button>
                  )}
                </div>
              )}

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => speakHinglish(summaryScript, language)}
                  className="min-h-[48px] rounded-xl bg-[var(--brand)] text-[var(--brand-fg)] text-sm font-extrabold flex items-center justify-center gap-2 active:scale-95 transition"
                >
                  <Volume2 className="w-4 h-4" />
                  <span>{copy.listen}</span>
                </button>
                <button
                  type="button"
                  onClick={stopSpeaking}
                  className="min-h-[48px] rounded-xl bg-[var(--surface-subtle)] text-sm font-bold flex items-center justify-center gap-2 active:scale-95 transition"
                >
                  <VolumeX className="w-4 h-4" />
                  <span>{isHi ? 'रोकें' : 'Stop'}</span>
                </button>
              </div>
              </motion.div>
            </div>
          </>
        )}
      </AnimatePresence>
    </>
  );
};

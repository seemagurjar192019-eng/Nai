'use client';

import React from 'react';
import { Calendar, Check } from 'lucide-react';
import { DetentSheetOverlay } from '../motion/DetentSheetOverlay';
import { haptics } from '@/utils/haptics';
import type { FinancialYearId } from '@/lib/fy-session';
import type { LanguageCode } from '@/lib/types';
import { formatFinancialYearLabel } from '@/lib/fy-session';

export interface FySelectorSheetProps {
  open: boolean;
  onClose: () => void;
  availableFys: FinancialYearId[];
  activeFyId: FinancialYearId;
  currentFyId: FinancialYearId;
  language?: LanguageCode;
  onSelectFy: (fy: FinancialYearId) => void;
}

export const FySelectorSheet: React.FC<FySelectorSheetProps> = ({
  open,
  onClose,
  availableFys,
  activeFyId,
  currentFyId,
  language = 'en',
  onSelectFy,
}) => {
  const isHindi = language === 'hi';

  return (
    <DetentSheetOverlay
      open={open}
      onClose={onClose}
      title={isHindi ? 'वित्तीय वर्ष चुनें' : 'Select Financial Year'}
      subtitle={
        isHindi
          ? 'बहीखाता, ब्याज और खेती का सत्र चुनें'
          : 'Filter khata, interest, and farm records by session'
      }
      initialDetent="peek"
    >
      <div className="space-y-2 pb-safe">
        {availableFys.map((fy) => {
          const isSelected = activeFyId === fy;
          const isOngoing = fy === currentFyId;
          const isAll = fy === 'all';
          const label = formatFinancialYearLabel(fy, isHindi, currentFyId);

          return (
            <button
              key={fy}
              type="button"
              onClick={() => {
                haptics.select();
                onSelectFy(fy);
                onClose();
              }}
              className={`w-full min-h-[58px] p-3.5 rounded-2xl flex items-center justify-between text-left transition ${
                isSelected
                  ? 'bg-[var(--brand)] text-[var(--brand-fg)] shadow-sm'
                  : 'bg-[var(--surface-subtle)] border border-[var(--glass-border)] text-[var(--ink)] hover:bg-[var(--brand-tint)]'
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                    isSelected
                      ? 'bg-black/15 text-[var(--brand-fg)]'
                      : 'bg-[var(--surface)] text-[var(--ink-muted)]'
                  }`}
                >
                  <Calendar className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-display font-extrabold text-sm sm:text-base leading-tight">
                      {label}
                    </span>
                    {isOngoing && (
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          isSelected
                            ? 'bg-black/25 text-[var(--brand-fg)]'
                            : 'bg-[var(--debit-tint)] text-[var(--debit-green)]'
                        }`}
                      >
                        {isHindi ? 'चालू सत्र' : 'Ongoing'}
                      </span>
                    )}
                  </div>
                  <p
                    className={`text-xs mt-0.5 truncate ${
                      isSelected ? 'text-[var(--brand-fg)]/85' : 'text-[var(--ink-muted)]'
                    }`}
                  >
                    {isAll
                      ? isHindi
                        ? 'शुरू से अब तक का पूरा इतिहास'
                        : 'Complete history since beginning'
                      : isHindi
                        ? 'पिछला शेष B/F सुरक्षित · केवल इस सत्र की एंट्री'
                        : 'Prior B/F preserved · session entries only'}
                  </p>
                </div>
              </div>
              <div
                className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 ml-2 ${
                  isSelected
                    ? 'bg-white text-[var(--brand)]'
                    : 'border border-[var(--glass-border)] text-transparent'
                }`}
              >
                <Check className="w-3.5 h-3.5 stroke-[3]" />
              </div>
            </button>
          );
        })}
      </div>
    </DetentSheetOverlay>
  );
};

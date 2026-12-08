'use client';

import React, { useRef } from 'react';
import {
  motion,
  useMotionTemplate,
  useMotionValue,
  useReducedMotion,
  useSpring,
  type MotionValue,
} from 'framer-motion';
import { ArrowDown, ArrowUp, Calendar, Eye, EyeOff, Volume2, Wallet } from 'lucide-react';
import type { FilterAdaptiveHeroSummary } from '@/lib/fy-session';
import { formatExactINR, formatINRCompact, getAppCopy } from '@/lib/i18n';
import type { PersonaAdaptation, PersonaCapabilities } from '@/lib/persona';
import type { LanguageCode } from '@/lib/types';
import type { NetCashflowSummary } from '@/lib/ucred-intelligence';
import { haptics } from '@/utils/haptics';
import { OdometerNumber } from './OdometerNumber';
import { SNAPPY_SPRING, SPATIAL_SPRING } from './SpatialMotionEngine';

export interface HeroBalanceCardProps {
  cashflow: NetCashflowSummary;
  adaptiveHero?: FilterAdaptiveHeroSummary;
  fyLabel?: string;
  onCycleFy?: () => void;
  onOpenFySelector?: () => void;
  openingBalanceSummary?: { receivable: number; payable: number; count: number } | null;
  partyCount: number;
  cashDrawerBalance?: number;
  todayInflow?: number;
  todayOutflow?: number;
  weeklyVelocity?: number[];
  hideBalance: boolean;
  capabilities: PersonaCapabilities;
  personaAdaptation: PersonaAdaptation;
  language?: LanguageCode;
  heroOpacity?: MotionValue<number>;
  heroScale?: MotionValue<number>;
  heroY?: MotionValue<number>;
  onToggleHideBalance: () => void;
  onOpenDailySummary: () => void;
  onSelectReceivable?: () => void;
  onSelectPayable?: () => void;
  onSelectGalla?: () => void;
}

const TILT_SPRING = { stiffness: 320, damping: 25, mass: 0.6 };

export const HeroBalanceCard: React.FC<HeroBalanceCardProps> = ({
  cashflow,
  adaptiveHero,
  fyLabel,
  onCycleFy,
  onOpenFySelector,
  openingBalanceSummary,
  partyCount,
  cashDrawerBalance,
  todayInflow = 0,
  todayOutflow = 0,
  weeklyVelocity,
  hideBalance,
  capabilities,
  personaAdaptation,
  language = 'en',
  heroOpacity,
  heroScale,
  heroY,
  onToggleHideBalance,
  onOpenDailySummary,
  onSelectReceivable,
  onSelectPayable,
  onSelectGalla,
}) => {
  const prefersReducedMotion = useReducedMotion();
  const cardRef = useRef<HTMLDivElement>(null);
  const copy = getAppCopy(language);

  const rawRotateX = useMotionValue(0);
  const rawRotateY = useMotionValue(0);
  const rawSheenOpacity = useMotionValue(0);
  const sheenX = useMotionValue(50);
  const sheenY = useMotionValue(50);

  const rotateX = useSpring(rawRotateX, TILT_SPRING);
  const rotateY = useSpring(rawRotateY, TILT_SPRING);
  const sheenOpacity = useSpring(rawSheenOpacity, TILT_SPRING);

  const sheenBg = useMotionTemplate`radial-gradient(circle 280px at ${sheenX}% ${sheenY}%, rgba(255, 255, 255, 0.45) 0%, transparent 68%)`;

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (prefersReducedMotion || !cardRef.current) return;
    const rect = cardRef.current.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const pctX = Math.max(0, Math.min(100, (x / rect.width) * 100));
    const pctY = Math.max(0, Math.min(100, (y / rect.height) * 100));
    const tiltX = ((x - rect.width / 2) / (rect.width / 2)) * 4.5;
    const tiltY = ((y - rect.height / 2) / (rect.height / 2)) * 4.5;

    rawRotateX.set(-tiltY);
    rawRotateY.set(tiltX);
    sheenX.set(pctX);
    sheenY.set(pctY);
    rawSheenOpacity.set(1);
  };

  const handlePointerLeave = () => {
    rawRotateX.set(0);
    rawRotateY.set(0);
    rawSheenOpacity.set(0);
  };

  const displayRec = adaptiveHero ? adaptiveHero.receivableTotal : cashflow.totalReceivable;
  const displayPay = adaptiveHero ? adaptiveHero.payableTotal : cashflow.totalPayable;
  const totalVolume = displayRec + displayPay;
  const hasVolume = totalVolume > 0;
  const receivableRatio = adaptiveHero
    ? adaptiveHero.ratio
    : hasVolume
      ? Math.max(0.04, Math.min(0.96, cashflow.totalReceivable / totalVolume))
      : 0.5;

  const isPersonal = capabilities.focus === 'personal';
  const lenaLabel = copy.isHindi
    ? copy.receivable
    : isPersonal
      ? 'You Will Get'
      : capabilities.lenaLabel;
  const denaLabel = copy.isHindi
    ? copy.payable
    : isPersonal
      ? 'You Will Give'
      : capabilities.denaLabel;

  const netPositive = adaptiveHero ? adaptiveHero.headlineDirection === 'positive' : cashflow.netCashflow > 0;
  const netNegative = adaptiveHero ? adaptiveHero.headlineDirection === 'negative' : cashflow.netCashflow < 0;
  const absNet = adaptiveHero ? adaptiveHero.headlineAmount : Math.abs(cashflow.netCashflow);
  const effectiveCount = adaptiveHero ? adaptiveHero.matchingCount : partyCount;

  const statusDirectionLabel = adaptiveHero
    ? adaptiveHero.statusLabel
    : netPositive
      ? copy.isHindi
        ? `${copy.netBalance} (${lenaLabel})`
        : `Net ${lenaLabel}`
      : netNegative
        ? copy.isHindi
          ? `${copy.netBalance} (${denaLabel})`
          : `Net ${denaLabel}`
        : copy.settled;

  const hasTodayFlow = todayInflow > 0 || todayOutflow > 0;
  const showCashColumn = !isPersonal && capabilities.showGalla && cashDrawerBalance !== undefined;
  const showPayableColumn = isPersonal || capabilities.showSuppliers;
  const footerCols =
    isPersonal
      ? 'grid-cols-2'
      : capabilities.showSuppliers && showCashColumn
        ? 'grid-cols-3'
        : capabilities.showSuppliers || showCashColumn
          ? 'grid-cols-2'
          : 'grid-cols-1';

  const displayedHeadlineText = hideBalance
    ? '₹••••'
    : formatExactINR(absNet);
  const headlineChars = displayedHeadlineText.length;
  const balanceFontSize =
    headlineChars >= 15
      ? 'text-[19px] sm:text-[24px]'
      : headlineChars >= 12
        ? 'text-[22px] sm:text-[26px]'
        : headlineChars >= 10
          ? 'text-[24px] sm:text-[30px]'
          : headlineChars >= 8
            ? 'text-[28px] sm:text-[36px]'
            : 'text-[34px] sm:text-[44px]';

  const headlineColorClass =
    adaptiveHero && adaptiveHero.headlineAmount > 0
      ? netPositive
        ? 'text-[var(--debit-green)]'
        : netNegative
          ? 'text-[var(--credit-red)]'
          : 'text-[var(--ink)]'
      : 'text-[var(--ink)]';

  return (
    <motion.section
      ref={cardRef}
      aria-label="Net Balance Overview"
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      onPointerUp={handlePointerLeave}
      onPointerCancel={handlePointerLeave}
      style={
        prefersReducedMotion
          ? undefined
          : {
              opacity: heroOpacity,
              scale: heroScale,
              y: heroY,
              rotateX,
              rotateY,
              perspective: 1000,
            }
      }
      className="liquid-wallet-card ios-liquid-glass-thick relative rounded-[26px] p-4 sm:p-5 space-y-3 will-change-transform origin-top select-none overflow-hidden"
    >
      {!prefersReducedMotion && (
        <motion.div
          aria-hidden="true"
          style={{
            opacity: sheenOpacity,
            background: sheenBg,
          }}
          className="pointer-events-none absolute inset-0 z-0 will-change-transform dark:opacity-[0.06]"
        />
      )}

      {/* Top Row: Filter-Aware Kicker + FY Switcher + Privacy Eye & Listen Pill */}
      <div className="relative z-10 flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5 text-xs font-medium text-[var(--ink-muted)] min-w-0">
            <span className="text-[var(--ink)] font-semibold truncate">{statusDirectionLabel}</span>
            <span aria-hidden="true">·</span>
            <span className="font-tabular tracking-normal shrink-0">
              {copy.isHindi
                ? `${effectiveCount} ${copy.contacts}`
                : `${effectiveCount} ${effectiveCount === 1 ? 'Party' : 'Parties'}`}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-1.5 mt-1">
            <p className="text-[11px] font-normal text-[var(--ink-muted)] truncate">
              {copy.isHindi
                ? `${personaAdaptation.focusBadge} खाता`
                : `${personaAdaptation.focusBadge} Ledger`}
            </p>
            {fyLabel && (
              <button
                type="button"
                onClick={() => {
                  haptics.tap();
                  (onOpenFySelector || onCycleFy)?.();
                }}
                aria-label={copy.isHindi ? 'वित्तीय वर्ष बदलें' : 'Select financial year'}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[var(--surface-subtle)] border border-[var(--glass-border)] text-[10px] font-bold text-[var(--ink)] active:scale-95 transition whitespace-nowrap"
              >
                <Calendar className="w-2.5 h-2.5 text-[var(--ink-muted)] shrink-0" />
                <span>{fyLabel}</span>
              </button>
            )}
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <motion.button
            whileTap={{ scale: 0.965 }}
            transition={SNAPPY_SPRING}
            type="button"
            onPointerDown={(e) => haptics.pointerTap(e)}
            onClick={(e) => {
              haptics.clickFallbackTap(e.detail);
              onToggleHideBalance();
            }}
            aria-label={
              hideBalance
                ? copy.isHindi
                  ? 'बैलेंस दिखाएं'
                  : 'Show balances'
                : copy.isHindi
                  ? 'बैलेंस छुपाएं'
                  : 'Hide balances'
            }
            className="w-10 h-10 rounded-full ios-liquid-glass-clear flex items-center justify-center text-[var(--ink)] transition hover:bg-[var(--brand-tint)] will-change-transform"
          >
            {hideBalance ? (
              <EyeOff className="w-4 h-4" strokeWidth={1.6} />
            ) : (
              <Eye className="w-4 h-4" strokeWidth={1.6} />
            )}
          </motion.button>

          <motion.button
            whileTap={{ scale: 0.965 }}
            transition={SNAPPY_SPRING}
            type="button"
            onPointerDown={(e) => haptics.pointerTap(e)}
            onClick={(e) => {
              haptics.clickFallbackTap(e.detail);
              onOpenDailySummary();
            }}
            aria-label={copy.listen}
            className="min-h-[40px] px-3 sm:px-3.5 rounded-full ios-liquid-glass-clear text-[var(--ink)] text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap transition hover:bg-[var(--brand-tint)] will-change-transform"
          >
            <Volume2 className="w-3.5 h-3.5 shrink-0" strokeWidth={1.6} />
            <span>{copy.listen}</span>
          </motion.button>
        </div>
      </div>

      {/* Center Display: Filter-Linked Tabular Headline + Delta + Segmented Ratio Meter */}
      <div className="relative z-10 space-y-2.5">
        <div className="flex items-baseline justify-between gap-2 overflow-hidden">
          <div className="min-w-0 flex-1 overflow-hidden">
            <p className={`font-display ${balanceFontSize} font-bold leading-none tracking-[-0.035em] ${headlineColorClass} whitespace-nowrap truncate`}>
              <OdometerNumber
                value={absNet}
                hidden={hideBalance}
                prefix={netNegative && (!adaptiveHero || adaptiveHero.headlineAmount > 0) ? '-' : ''}
                exact
              />
            </p>
            {!hideBalance && absNet >= 10000000 && (
              <p className="text-[10px] font-medium font-tabular text-[var(--ink-muted)] mt-0.5">
                ({netNegative && (!adaptiveHero || adaptiveHero.headlineAmount > 0) ? '-' : ''}{formatINRCompact(absNet)})
              </p>
            )}
          </div>

          <p className="text-[11px] font-medium font-tabular text-[var(--ink-muted)] shrink-0 whitespace-nowrap">
            {hideBalance ? (
              copy.isHindi ? 'गोपनीय' : 'Private'
            ) : hasTodayFlow ? (
              <>
                {copy.today}{' '}
                <span className="text-[var(--debit-green)] font-semibold">
                  +{formatExactINR(todayInflow)}
                </span>
                {' · '}
                <span className="text-[var(--credit-red)] font-semibold">
                  -{formatExactINR(todayOutflow)}
                </span>
              </>
            ) : adaptiveHero ? (
              adaptiveHero.subtitle
            ) : isPersonal ? (
              copy.isHindi
                ? `${effectiveCount} ${copy.contacts}`
                : `${effectiveCount} ${effectiveCount === 1 ? 'Person' : 'People'}`
            ) : (
              copy.isHindi ? 'सुरक्षित · तैयार' : 'On-device · Ready'
            )}
          </p>
        </div>

        {/* Opening Balance B/F Notice (Only when viewing a FY with carried-forward balances) */}
        {openingBalanceSummary && openingBalanceSummary.count > 0 && !hideBalance && (
          <p className="text-[10.5px] font-medium font-tabular text-[var(--ink-muted)] truncate">
            {copy.isHindi ? 'पिछला शेष:' : 'Carried B/F:'}{' '}
            {openingBalanceSummary.receivable > 0 && (
              <span className="text-[var(--debit-green)] font-semibold">
                +{formatExactINR(openingBalanceSummary.receivable)}
              </span>
            )}
            {openingBalanceSummary.receivable > 0 && openingBalanceSummary.payable > 0 && ' · '}
            {openingBalanceSummary.payable > 0 && (
              <span className="text-[var(--credit-red)] font-semibold">
                -{formatExactINR(openingBalanceSummary.payable)}
              </span>
            )}{' '}
            <span>({openingBalanceSummary.count})</span>
          </p>
        )}

        {/* Crisp 5px Segmented Ratio Bar */}
        <div className="relative h-[5px] w-full rounded-full bg-[var(--ink)]/[0.07] overflow-hidden">
          {!hasVolume ? (
            <div className="h-full w-full rounded-full bg-[var(--ink)]/[0.06]" />
          ) : (
            <>
              {displayPay > 0 && (
                <div className="absolute inset-0 bg-[var(--credit-red)]/80" />
              )}
              <motion.div
                initial={false}
                animate={{ scaleX: receivableRatio }}
                transition={SPATIAL_SPRING}
                className="relative z-10 h-full w-full origin-left bg-[var(--debit-green)]/85 will-change-transform"
              />
            </>
          )}
        </div>

        {!isPersonal && (
          <div className="pt-0.5 flex items-center justify-between gap-1.5 text-[10px] text-[var(--ink-muted)] font-tabular">
            <span>{copy.isHindi ? '7 दिन की गति' : '7d Cash Velocity'}</span>
            <div className="flex items-end gap-1 h-4">
              {(weeklyVelocity && weeklyVelocity.length === 7
                ? weeklyVelocity
                : [0, 0, 0, 0, 0, 0, 0]
              ).map((val, idx) => (
                <div
                  key={idx}
                  style={{ height: `${val > 0 ? Math.max(6, Math.round(val * 0.16)) : 4}px` }}
                  className={`w-1.5 rounded-full transition-all ${
                    val > 0
                      ? idx === 6
                        ? 'bg-[var(--brand)]'
                        : 'bg-[var(--ink)]/30'
                      : 'bg-[var(--ink)]/[0.10]'
                  }`}
                />
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Split Metric Cells separated by crisp vertical hairline dividers */}
      <div
        className={`relative z-10 grid ${footerCols} divide-x divide-[var(--glass-border)] pt-2.5 border-t border-[var(--glass-border)] font-tabular`}
      >
        <motion.button
          whileTap={{ scale: 0.965 }}
          transition={SNAPPY_SPRING}
          type="button"
          onPointerDown={(e) => haptics.pointerSelect(e)}
          onClick={(e) => {
            haptics.clickFallbackSelect(e.detail);
            onSelectReceivable?.();
          }}
          className="min-h-[44px] pr-2 py-0.5 text-left hover:opacity-80 transition min-w-0 will-change-transform"
        >
          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--ink-muted)] max-w-full">
            <ArrowDown className="w-3 h-3 shrink-0" strokeWidth={1.6} />
            <span className="truncate">{lenaLabel}</span>
          </span>
          <p className="font-display font-tabular text-[13px] sm:text-base font-semibold text-[var(--debit-green)] truncate mt-0.5 whitespace-nowrap">
            <OdometerNumber
              value={displayRec}
              hidden={hideBalance}
              exact
            />
          </p>
        </motion.button>

        {showPayableColumn && (
          <motion.button
            whileTap={{ scale: 0.965 }}
            transition={SNAPPY_SPRING}
            type="button"
            onPointerDown={(e) => haptics.pointerSelect(e)}
            onClick={(e) => {
              haptics.clickFallbackSelect(e.detail);
              onSelectPayable?.();
            }}
            className="min-h-[44px] px-2.5 py-0.5 text-left hover:opacity-80 transition min-w-0 will-change-transform"
          >
            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--ink-muted)] max-w-full">
              <ArrowUp className="w-3 h-3 shrink-0" strokeWidth={1.6} />
              <span className="truncate">{denaLabel}</span>
            </span>
            <p className="font-display font-tabular text-[13px] sm:text-base font-semibold text-[var(--credit-red)] truncate mt-0.5 whitespace-nowrap">
              <OdometerNumber
                value={displayPay}
                hidden={hideBalance}
                exact
              />
            </p>
          </motion.button>
        )}

        {showCashColumn && (
          <motion.button
            whileTap={{ scale: 0.965 }}
            transition={SNAPPY_SPRING}
            type="button"
            onPointerDown={(e) => haptics.pointerSelect(e)}
            onClick={(e) => {
              haptics.clickFallbackSelect(e.detail);
              onSelectGalla?.();
            }}
            className="min-h-[44px] pl-2.5 py-0.5 text-left hover:opacity-80 transition min-w-0 will-change-transform"
          >
            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--ink-muted)] max-w-full">
              <Wallet className="w-3 h-3 shrink-0" strokeWidth={1.6} />
              <span className="truncate">{copy.isHindi ? 'गल्ला' : 'Cash Drawer'}</span>
            </span>
            <p className="font-display font-tabular text-[13px] sm:text-base font-semibold text-[var(--ink)] truncate mt-0.5 whitespace-nowrap">
              <OdometerNumber
                value={cashDrawerBalance}
                hidden={hideBalance}
                exact
              />
            </p>
          </motion.button>
        )}
      </div>
    </motion.section>
  );
};

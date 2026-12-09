'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  Bell,
  BookOpen,
  Building2,
  Camera,
  Check,
  ChevronRight,
  Copy,
  CreditCard,
  Download,
  EyeOff,
  FileSpreadsheet,
  FileText,
  Fingerprint,
  Globe,
  HelpCircle,
  Lock,
  LogOut,
  MessageCircle,
  Moon,
  QrCode,
  RefreshCw,
  Share2,
  ShieldCheck,
  Shuffle,
  SlidersHorizontal,
  Sprout,
  Star,
  Store,
  Sun,
  Timer,
  Trash2,
  Upload,
  User,
  Volume2,
  X,
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import {
  buildUpiUri,
  formatExactINR,
  formatINR,
  formatLastBackupLabel,
  getAppCopy,
  isValidGstNumber,
  isValidIndianMobile,
  isValidUpiId,
  maskContactIdentifier,
  verifyGstinChecksum,
  verifyStoredPin,
} from '@/lib/i18n';
import { runCalcSelfTestSuite, type SelfTestSuiteResult } from '@/lib/calcSelfTest';
import { copyTextNatively, openExternalNativeUrl } from '@/lib/native-permissions';
import {
  isGenericProfileName,
  resolveWorkspaceDisplayName,
  type PersonaCategoryId,
} from '@/lib/persona';
import type { UnifiedAppPulse } from '@/lib/fy-session';
import { useBackStack } from '@/hooks/useBackStack';
import {
  getLastBackupAt,
  getPinCooldownSeconds,
  getScramblePinPadEnabled,
  recordLastBackupAt,
  recordPinFailure,
  resetPinGuard,
  setScramblePinPadEnabled,
  type AutoLockSeconds,
} from '@/lib/security';
import type {
  AppNotificationItem,
  AppearanceMode,
  Business,
  LanguageCode,
  LedgerAccount,
  LedgerTransaction,
} from '@/lib/types';
import {
  getHapticsEnabled,
  getSoundEnabled,
  haptics,
  setHapticsEnabled,
  setSoundEnabled,
} from '@/utils/haptics';
import {
  dispatchIslandToast,
} from '@/src/components/LiquidGlassSystem';
import { DetentSheetOverlay } from './motion/DetentSheetOverlay';
import { PhotoPickerSheet } from './motion/PhotoPickerSheet';
import { ProfileAvatar } from './motion/ProfileAvatar';
import { APPLE_EASE, SNAPPY_SPRING, SPATIAL_SPRING } from './motion/SpatialMotionEngine';
import { PWAInstallButton } from './PwaControls';
import { normalizeIndianPhoneInput } from '@/lib/ux-helpers';

export type SecondaryRoute =
  | 'settings'
  | 'business-profile'
  | 'account-summary'
  | 'multi-device'
  | 'help-support'
  | 'galla'
  | 'staff-audit';

export type MoreTarget =
  | SecondaryRoute
  | 'bills'
  | 'stock'
  | 'collection'
  | 'scan-parchi';

export type ThemeAccentId = 'sapphire' | 'rose' | 'onyx';

const SEG_SPRING = SPATIAL_SPRING;

function InsetSectionLabel({ children }: { children: React.ReactNode }) {
  return (
    <p className="px-2 pb-1.5 text-xs font-bold text-[var(--ink-muted)]">
      {children}
    </p>
  );
}

function SpringSwitch({
  checked,
}: {
  checked: boolean;
}) {
  const prefersReducedMotion = useReducedMotion();
  return (
    <span
      className={`w-[50px] h-[30px] rounded-full p-[3px] transition-colors flex items-center shrink-0 ${
        checked ? 'bg-[var(--debit-green)] justify-end' : 'bg-[var(--surface-subtle)] justify-start'
      }`}
    >
      <motion.span
        layout={!prefersReducedMotion}
        whileTap={prefersReducedMotion ? undefined : { scaleX: 1.18, scaleY: 0.92 }}
        transition={SEG_SPRING}
        className="w-6 h-6 rounded-full bg-white shadow-sm will-change-transform"
      />
    </span>
  );
}

interface SettingsViewProps {
  language?: LanguageCode;
  appearance: AppearanceMode;
  resolvedAppearance?: 'light' | 'dark';
  accentTheme?: ThemeAccentId;
  mobileNumber: string;
  verifiedPhone: string;
  backupAccountLabel?: string;
  isBackupSignedIn?: boolean;
  hasRemoteBackup?: boolean;
  backupBusy?: boolean;
  lastBackupLabel?: string;
  workspaceBadge?: string;
  activeFocus?: PersonaCategoryId;
  business: Business;
  appLockPin: string;
  isGuestMode?: boolean;
  showBackButton?: boolean;
  showGalla?: boolean;
  showStock?: boolean;
  showGstBills?: boolean;
  showStaffAudit?: boolean;
  autoLockSeconds?: AutoLockSeconds;
  privacyCurtainEnabled?: boolean;
  webAuthnSupported?: boolean;
  passkeyEnabled?: boolean;
  onChangeLanguage?: (lang: LanguageCode) => Promise<void> | void;
  onOpenCloudSync?: () => void;
  onBackupNow?: () => void;
  onRestoreBackup?: () => void;
  onDeleteRemoteBackup?: () => void;
  onOpenWorkspaces?: () => void;
  onOpenBusinessProfile?: () => void;
  onOpenGalla?: () => void;
  onOpenStock?: () => void;
  onOpenBills?: () => void;
  onOpenStaffAudit?: () => void;
  onOpenAccountSummary?: () => void;
  onOpenMultiDevice?: () => void;
  onOpenHelp?: () => void;
  onBack?: () => void;
  onChangeAppearance: (mode: AppearanceMode) => Promise<void>;
  onSelectAccentTheme?: (theme: ThemeAccentId) => Promise<void> | void;
  onSaveMobile: (phone: string) => Promise<void>;
  onSaveUpiId: (upiId: string) => Promise<void>;
  onSavePin: (pin: string) => Promise<void>;
  onChangeAutoLockSeconds?: (seconds: AutoLockSeconds) => void;
  onTogglePrivacyCurtain?: (enabled: boolean) => void;
  onTogglePasskey?: (enable: boolean) => Promise<boolean>;
  onGetRecoveryKey?: () => Promise<string>;
  onExportCsv: () => Promise<void> | void;
  onExportJson: () => Promise<void> | void;
  onExportCompletePdf?: () => Promise<void> | void;
  onExportInterestPdf?: () => Promise<void> | void;
  diagnostics?: UnifiedAppPulse;
  fyLabel?: string;
  onRestoreJson: (file: File, options?: { mode?: 'merge' | 'replace' }) => Promise<void>;
  onClearAll: () => Promise<void>;
  onDeleteAccount: () => Promise<void>;
  onLogout: () => Promise<void>;
  onOpenLegal?: (tab?: 'terms' | 'privacy') => void;
  sunlightMode?: boolean;
  onToggleSunlightMode?: () => void;
  profilePhoto?: string;
  onSaveProfilePhoto?: (dataUrl: string) => Promise<void> | void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  language = 'en',
  appearance,
  resolvedAppearance = 'light',
  mobileNumber,
  verifiedPhone,
  backupAccountLabel = '',
  isBackupSignedIn = false,
  hasRemoteBackup = false,
  backupBusy = false,
  lastBackupLabel: propLastBackupLabel,
  workspaceBadge,
  activeFocus,
  business,
  appLockPin,
  showBackButton = true,
  autoLockSeconds = 0,
  privacyCurtainEnabled = false,
  webAuthnSupported = false,
  passkeyEnabled = false,
  onChangeLanguage,
  onOpenCloudSync,
  onBackupNow,
  onRestoreBackup,
  onDeleteRemoteBackup,
  onOpenWorkspaces,
  onOpenBusinessProfile,
  onOpenHelp,
  onOpenLegal,
  onBack,
  onChangeAppearance,
  onSaveMobile,
  onSaveUpiId,
  onSavePin,
  onChangeAutoLockSeconds,
  onTogglePrivacyCurtain,
  onTogglePasskey,
  onGetRecoveryKey,
  onExportCsv,
  onExportJson,
  onExportCompletePdf,
  onExportInterestPdf,
  diagnostics,
  fyLabel,
  onRestoreJson,
  onClearAll,
  onDeleteAccount,
  onLogout,
  sunlightMode = false,
  onToggleSunlightMode,
  profilePhoto,
  onSaveProfilePhoto,
}) => {
  const [activeSheet, setActiveSheet] = useState<
    | null
    | 'account'
    | 'security'
    | 'payments'
    | 'backup'
    | 'support'
    | 'self-test'
    | 'clear-data'
    | 'delete-account'
    | 'photo'
  >(null);

  const [phoneInput, setPhoneInput] = useState(mobileNumber);
  const [upiInput, setUpiInput] = useState(business.upiId || '');
  const [pinInput, setPinInput] = useState('');
  const [dangerConfirmInput, setDangerConfirmInput] = useState('');
  const [restoreMode, setRestoreMode] = useState<'merge' | 'replace'>('merge');
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [sheetError, setSheetError] = useState('');
  const [busyAction, setBusyAction] = useState('');
  const [soundEnabled, setSoundState] = useState<boolean>(() => getSoundEnabled());
  const [hapticsEnabled, setHapticsState] = useState<boolean>(() => getHapticsEnabled());
  const [scramblePinPad, setScramblePinPadState] = useState<boolean>(() =>
    getScramblePinPadEnabled()
  );
  const [lastBackupAtIso, setLastBackupAtIso] = useState<string | null>(() => getLastBackupAt());
  const [recoveryKeyValue, setRecoveryKeyValue] = useState('');
  const [recoveryCopied, setRecoveryCopied] = useState(false);
  const [upiCopied, setUpiCopied] = useState(false);
  const [selfTestResult, setSelfTestResult] = useState<SelfTestSuiteResult | null>(null);
  const [selfTestCopied, setSelfTestCopied] = useState(false);
  const restoreRef = useRef<HTMLInputElement | null>(null);

  const isHi = language === 'hi';
  const copy = getAppCopy(language);

  useBackStack(Boolean(activeSheet), () => {
    setDangerConfirmInput('');
    setActiveSheet(null);
  });

  const isDarkActive =
    appearance === 'dark' || (appearance === 'system' && resolvedAppearance === 'dark');
  const feedbackActive = soundEnabled || hapticsEnabled;

  const resolvedFocus: PersonaCategoryId =
    activeFocus ||
    (workspaceBadge === 'Agriculture' || workspaceBadge === copy.agriculture
      ? 'mandi'
      : workspaceBadge === 'Wholesale' || workspaceBadge === copy.wholesale
        ? 'wholesale'
        : workspaceBadge === 'Store' || workspaceBadge === 'Retail Store' || workspaceBadge === copy.store
          ? 'kirana'
          : 'personal');
  const isPersonal = resolvedFocus === 'personal';
  const isAgriculture = resolvedFocus === 'mandi';
  const isDefaultStoreName = isGenericProfileName(business.name);
  const displayShopName = resolveWorkspaceDisplayName(business.name, resolvedFocus, language);
  const maskedIdentity = backupAccountLabel || maskContactIdentifier(verifiedPhone);
  const maskedShopMobile = maskContactIdentifier(mobileNumber);
  const lastBackupLabel =
    propLastBackupLabel || formatLastBackupLabel(lastBackupAtIso, undefined, language);

  const autoLockLabel =
    autoLockSeconds === 60
      ? '1m'
      : autoLockSeconds === 300
        ? '5m'
        : autoLockSeconds === 900
          ? '15m'
          : copy.off;

  const securityRightValue = appLockPin
    ? autoLockSeconds > 0
      ? `PIN · ${autoLockLabel}`
      : `PIN ${copy.on}`
    : passkeyEnabled
      ? 'Passkey'
      : copy.off;

  const flash = (msg: string) => {
    setErrorMsg('');
    setStatusMsg(msg);
    dispatchIslandToast({ kind: 'info', title: msg });
    setTimeout(() => setStatusMsg(''), 3000);
  };

  const runSafely = async (
    actionKey: string,
    fn: () => Promise<void>,
    successMsg?: string,
    closeSheetOnSuccess = false
  ) => {
    setErrorMsg('');
    setSheetError('');
    setBusyAction(actionKey);
    try {
      await fn();
      if (successMsg) flash(successMsg);
      if (closeSheetOnSuccess) setActiveSheet(null);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Action failed. Please try again.';
      if (activeSheet) setSheetError(msg);
      else setErrorMsg(msg);
    } finally {
      setBusyAction('');
    }
  };

  const toggleSoundAndHaptics = () => {
    const next = !feedbackActive;
    setSoundEnabled(next);
    setHapticsEnabled(next);
    setSoundState(next);
    setHapticsState(next);
    if (next) haptics.tap();
    flash(
      next
        ? isHi
          ? 'आवाज़ और वाइब्रेशन चालू'
          : 'Sound & haptics on'
        : isHi
          ? 'आवाज़ और वाइब्रेशन बंद'
          : 'Sound & haptics off'
    );
  };

  return (
    <div className="max-w-[560px] mx-auto space-y-5 pb-36">
      {/* Header Row */}
      <div className="flex items-center justify-between gap-2">
        {showBackButton && onBack ? (
          <button
            type="button"
            onClick={() => {
              haptics.tap();
              onBack();
            }}
            className="inline-flex items-center gap-2 min-h-[44px] px-4 rounded-full liquid-glass text-sm font-bold text-[var(--ink)] active:scale-95 transition"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>{copy.settings}</span>
          </button>
        ) : (
          <div className="px-1">
            <h1 className="font-display text-2xl font-extrabold text-[var(--ink)] tracking-tight">
              {copy.settings}
            </h1>
          </div>
        )}

        {statusMsg && (
          <span className="text-xs font-bold px-3 py-1.5 rounded-full ios-liquid-glass-tinted-jama text-[var(--debit-green)]">
            {statusMsg}
          </span>
        )}
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="rounded-2xl ios-liquid-glass-tinted-udhar px-4 py-3 text-xs font-bold text-[var(--credit-red)] flex items-center justify-between gap-2"
        >
          <span>{errorMsg}</span>
          <button
            type="button"
            onClick={() => setErrorMsg('')}
            aria-label={copy.close}
            className="min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center active:scale-[0.965] transition"
          >
            <X className="w-4 h-4" strokeWidth={1.6} />
          </button>
        </div>
      )}

      {/* Identity, Theme & Feedback Card */}
      <section className="ios27-inset-group rounded-[24px] p-3.5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-3.5 min-w-0 flex-1">
            <motion.button
              type="button"
              whileTap={{ scale: 0.94 }}
              transition={SNAPPY_SPRING}
              aria-label={isHi ? 'प्रोफ़ाइल फोटो बदलें' : 'Change profile photo'}
              onClick={() => {
                if (!onSaveProfilePhoto) return;
                haptics.tap();
                setSheetError('');
                setActiveSheet('photo');
              }}
              className="relative shrink-0 rounded-full focus:outline-none focus:ring-2 focus:ring-[var(--brand)] will-change-transform"
            >
              <ProfileAvatar
                src={profilePhoto || business.logoImage}
                name={displayShopName}
                sizeClass="w-12 h-12 ring-1 ring-[var(--glass-border)]"
                textClass="text-base"
                monochromeFallback
                pulseOnUpdate
              />
              {onSaveProfilePhoto && (
                <span
                  aria-hidden="true"
                  className="absolute -bottom-0.5 -right-0.5 w-5 h-5 rounded-full bg-[var(--brand)] text-[var(--brand-fg)] border border-[var(--surface)] flex items-center justify-center shadow-sm"
                >
                  <Camera className="w-2.5 h-2.5" strokeWidth={2.2} />
                </span>
              )}
            </motion.button>

            <button
              type="button"
              onClick={() => {
                haptics.tap();
                if (!isBackupSignedIn && onOpenCloudSync) {
                  onOpenCloudSync();
                } else {
                  setSheetError('');
                  setRecoveryKeyValue('');
                  setRecoveryCopied(false);
                  setActiveSheet('account');
                }
              }}
              className="flex-1 min-w-0 flex items-center justify-between gap-2 text-left active:scale-[0.99] transition"
            >
              <div className="min-w-0">
                <p className="font-display text-base font-extrabold text-[var(--ink)] truncate">
                  {displayShopName}
                </p>
                <p className="text-xs font-semibold text-[var(--ink-muted)] truncate">
                  {isBackupSignedIn
                    ? `${isHi ? 'Gmail बैकअप' : 'Gmail Backup'}${maskedIdentity ? ` · ${maskedIdentity}` : ''}`
                    : isHi
                      ? 'फोन में सेव · बैकअप बंद'
                      : 'Local Vault · Backup Off'}
                </p>
              </div>

              <span className="inline-flex items-center gap-1 text-xs font-bold text-[var(--ink)] shrink-0">
                <span>{isBackupSignedIn ? copy.backup : isHi ? 'जोड़ें' : 'Connect'}</span>
                <ChevronRight className="w-4 h-4 text-[var(--ink-muted)]" />
              </span>
            </button>
          </div>
        </div>

        {/* Compact Light/Dark Switch + Single Sound & Haptics Toggle */}
        <div className="pt-2.5 border-t border-[var(--glass-border)] flex flex-wrap items-center justify-between gap-2">
          <div
            role="group"
            aria-label={copy.themeLabel}
            className="relative grid grid-cols-2 rounded-xl bg-[var(--surface-subtle)] p-0.5 border border-[var(--glass-border)] shrink-0"
          >
            <motion.button
              type="button"
              whileTap={{ scale: 0.965 }}
              transition={SEG_SPRING}
              onPointerDown={(e) => haptics.pointerSelect(e)}
              onClick={(e) => {
                haptics.clickFallbackSelect(e.detail);
                void onChangeAppearance('light');
                flash(isHi ? 'लाइट थीम' : 'Light theme');
              }}
              className={`relative min-h-[40px] px-3 rounded-[10px] text-[11px] sm:text-xs font-bold inline-flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors will-change-transform ${
                !isDarkActive ? 'text-[var(--ink)]' : 'text-[var(--ink-muted)]'
              }`}
            >
              {!isDarkActive && (
                <motion.span
                  layoutId="settingsAppearancePill"
                  transition={SEG_SPRING}
                  className="absolute inset-0 rounded-[10px] bg-[var(--surface)] shadow-xs will-change-transform"
                />
              )}
              <Sun className="relative z-10 w-3.5 h-3.5 shrink-0" strokeWidth={1.6} />
              <span className="relative z-10">{copy.light}</span>
            </motion.button>
            <motion.button
              type="button"
              whileTap={{ scale: 0.965 }}
              transition={SEG_SPRING}
              onPointerDown={(e) => haptics.pointerSelect(e)}
              onClick={(e) => {
                haptics.clickFallbackSelect(e.detail);
                void onChangeAppearance('dark');
                flash(isHi ? 'डार्क थीम' : 'Dark theme');
              }}
              className={`relative min-h-[40px] px-3 rounded-[10px] text-[11px] sm:text-xs font-bold inline-flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors will-change-transform ${
                isDarkActive ? 'text-[var(--ink)]' : 'text-[var(--ink-muted)]'
              }`}
            >
              {isDarkActive && (
                <motion.span
                  layoutId="settingsAppearancePill"
                  transition={SEG_SPRING}
                  className="absolute inset-0 rounded-[10px] bg-[var(--surface)] shadow-xs will-change-transform"
                />
              )}
              <Moon className="relative z-10 w-3.5 h-3.5 shrink-0" strokeWidth={1.6} />
              <span className="relative z-10">{copy.dark}</span>
            </motion.button>
          </div>

          <motion.button
            type="button"
            role="switch"
            aria-checked={feedbackActive}
            whileTap={{ scale: 0.965 }}
            transition={SEG_SPRING}
            onPointerDown={(e) => {
              if (!feedbackActive) return;
              haptics.pointerTap(e);
            }}
            onClick={(e) => {
              if (e.detail === 0 && feedbackActive) haptics.tap();
              toggleSoundAndHaptics();
            }}
            className={`min-h-[44px] px-3 rounded-xl border text-[11px] sm:text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors will-change-transform ${
              feedbackActive
                ? 'bg-[var(--surface)] border-[var(--glass-border)] text-[var(--ink)] shadow-xs'
                : 'bg-[var(--surface-subtle)] border-transparent text-[var(--ink-muted)]'
            }`}
          >
            <Volume2 className="w-3.5 h-3.5 shrink-0" strokeWidth={1.6} />
            <span>{isHi ? 'आवाज़' : 'Sound & Haptics'}</span>
            <motion.span
              animate={{ scale: feedbackActive ? 1.12 : 0.9 }}
              transition={SEG_SPRING}
              className={`w-2 h-2 rounded-full shrink-0 will-change-transform ${
                feedbackActive ? 'bg-[var(--debit-green)]' : 'bg-[var(--ink-muted)]/40'
              }`}
            />
          </motion.button>
        </div>
      </section>

      {/* Dedicated Language Section — Strictly English and हिंदी only */}
      {onChangeLanguage && (
        <div>
          <InsetSectionLabel>{copy.languageLabel}</InsetSectionLabel>
          <section className="ios27-inset-group rounded-[24px] p-3 min-[390px]:p-3.5 flex items-center justify-between gap-2 min-[390px]:gap-3">
            <span className="flex items-center gap-2.5 min-[390px]:gap-3 min-w-0">
              <span className="w-8 h-8 rounded-[9px] bg-[var(--surface-subtle)] border border-[var(--glass-border)] text-[var(--ink)] flex items-center justify-center shrink-0">
                <Globe className="w-4 h-4" strokeWidth={1.6} />
              </span>
              <span className="text-[13px] min-[390px]:text-sm font-semibold text-[var(--ink)] whitespace-nowrap">
                {isHi ? 'ऐप की भाषा' : 'App Language'}
              </span>
            </span>
            <div
              role="group"
              aria-label={copy.languageLabel}
              className="relative grid grid-cols-2 rounded-xl bg-[var(--surface-subtle)] p-0.5 border border-[var(--glass-border)] shrink-0"
            >
              {(
                [
                  { id: 'en', label: 'English' },
                  { id: 'hi', label: 'हिंदी' },
                ] as const
              ).map((opt) => {
                const active = language === opt.id;
                return (
                  <motion.button
                    key={opt.id}
                    type="button"
                    whileTap={{ scale: 0.965 }}
                    transition={SEG_SPRING}
                    onPointerDown={(e) => haptics.pointerSelect(e)}
                    onClick={(e) => {
                      haptics.clickFallbackSelect(e.detail);
                      void onChangeLanguage(opt.id);
                      flash(opt.id === 'hi' ? 'भाषा: हिंदी' : 'Language: English');
                    }}
                    className={`relative min-h-[40px] px-3 min-[390px]:px-3.5 rounded-[10px] text-xs font-extrabold whitespace-nowrap transition-colors will-change-transform ${
                      active ? 'text-[var(--ink)]' : 'text-[var(--ink-muted)]'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="settingsLanguagePill"
                        transition={SEG_SPRING}
                        className="absolute inset-0 rounded-[10px] bg-[var(--surface)] shadow-xs will-change-transform"
                      />
                    )}
                    <span className="relative z-10">{opt.label}</span>
                  </motion.button>
                );
              })}
            </div>
          </section>
        </div>
      )}

      {/* Group 1: Account / Personal / Farm */}
      <div>
        <InsetSectionLabel>
          {isPersonal ? copy.personal : isAgriculture ? copy.agriculture : copy.store}
        </InsetSectionLabel>
        <section className="ios27-inset-group rounded-[24px] divide-y divide-[var(--glass-border)] overflow-hidden">
          {onOpenBusinessProfile && (
            <button
              type="button"
              onClick={() => {
                haptics.tap();
                onOpenBusinessProfile();
              }}
              className="w-full min-h-[54px] px-4 flex items-center justify-between gap-3 text-left hover:bg-[var(--surface-subtle)]/50 transition"
            >
              <span className="flex items-center gap-3 min-w-0">
                <span className="w-8 h-8 rounded-[9px] bg-[var(--surface-subtle)] border border-[var(--glass-border)] text-[var(--ink)] flex items-center justify-center shrink-0">
                  {isPersonal ? (
                    <User className="w-4 h-4" />
                  ) : isAgriculture ? (
                    <Sprout className="w-4 h-4" />
                  ) : (
                    <Store className="w-4 h-4" />
                  )}
                </span>
                <span className="text-sm font-semibold text-[var(--ink)] truncate">
                  {isHi
                    ? isAgriculture
                      ? 'खेत प्रोफ़ाइल'
                      : 'प्रोफ़ाइल'
                    : isPersonal
                      ? 'Profile'
                      : isAgriculture
                        ? 'Farm Profile'
                        : 'Profile'}
                </span>
              </span>
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--ink-muted)] shrink-0 max-w-[155px]">
                <span className="truncate">
                  {!isPersonal && !isAgriculture && business.gstNumber
                    ? business.gstNumber
                    : isAgriculture && business.category && business.category !== 'General Store'
                      ? business.category
                      : isDefaultStoreName
                        ? isHi
                          ? 'नाम लिखें'
                          : 'Set Name'
                        : displayShopName}
                </span>
                <ChevronRight className="w-4 h-4 shrink-0" />
              </span>
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              haptics.tap();
              setSheetError('');
              setPhoneInput(mobileNumber);
              setUpiInput(business.upiId || '');
              setActiveSheet('payments');
            }}
            className="w-full min-h-[54px] px-4 flex items-center justify-between gap-3 text-left hover:bg-[var(--surface-subtle)]/50 transition"
          >
            <span className="flex items-center gap-3 min-w-0">
              <span className="w-8 h-8 rounded-[9px] bg-[var(--surface-subtle)] border border-[var(--glass-border)] text-[var(--ink)] flex items-center justify-center shrink-0">
                <QrCode className="w-4 h-4" />
              </span>
              <span className="text-sm font-semibold text-[var(--ink)] truncate">
                {isHi ? 'UPI QR और मोबाइल' : 'UPI QR & Mobile'}
              </span>
            </span>
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--ink-muted)] shrink-0 max-w-[155px]">
              <span className="truncate">
                {business.upiId || maskedShopMobile || (isHi ? 'सेट करें' : 'Set Up')}
              </span>
              <ChevronRight className="w-4 h-4 shrink-0" />
            </span>
          </button>

          {onOpenWorkspaces && (
            <button
              type="button"
              onClick={() => {
                haptics.tap();
                onOpenWorkspaces();
              }}
              className="w-full min-h-[54px] px-4 flex items-center justify-between gap-3 text-left hover:bg-[var(--surface-subtle)]/50 transition"
            >
              <span className="flex items-center gap-3 min-w-0">
                <span className="w-8 h-8 rounded-[9px] bg-[var(--surface-subtle)] border border-[var(--glass-border)] text-[var(--ink)] flex items-center justify-center shrink-0">
                  <SlidersHorizontal className="w-4 h-4" />
                </span>
                <span className="min-w-0">
                  <span className="block text-sm font-semibold text-[var(--ink)] truncate">
                    {isHi ? 'मोड' : 'Workspaces'}
                  </span>
                  <span className="block text-[11px] text-[var(--ink-muted)] truncate">
                    {isHi
                      ? `${copy.personal} · ${copy.agriculture}`
                      : 'Personal · Agriculture'}
                  </span>
                </span>
              </span>
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--ink-muted)] shrink-0">
                <span>{workspaceBadge || copy.personal}</span>
                <ChevronRight className="w-4 h-4 shrink-0" />
              </span>
            </button>
          )}

          {isAgriculture && onToggleSunlightMode && (
            <button
              type="button"
              role="switch"
              aria-checked={sunlightMode}
              onPointerDown={(e) => haptics.pointerSelect(e)}
              onClick={(e) => {
                haptics.clickFallbackSelect(e.detail);
                onToggleSunlightMode();
                flash(
                  isHi
                    ? sunlightMode
                      ? 'धूप मोड बंद'
                      : 'धूप मोड चालू'
                    : sunlightMode
                      ? 'Sunlight Mode off'
                      : 'Sunlight Mode on'
                );
              }}
              className="w-full min-h-[54px] px-4 flex items-center justify-between gap-3 text-left hover:bg-[var(--surface-subtle)]/50 transition"
            >
              <span className="flex items-center gap-3 min-w-0">
                <span className="w-8 h-8 rounded-[9px] bg-[var(--surface-subtle)] border border-[var(--glass-border)] text-[var(--ink)] flex items-center justify-center shrink-0">
                  <Sun className="w-4 h-4" strokeWidth={1.6} />
                </span>
                <span className="min-w-0">
                  <span className="block text-sm font-semibold text-[var(--ink)] truncate">
                    {isHi ? 'धूप मोड' : 'Sunlight Mode'}
                  </span>
                  <span className="block text-[11px] text-[var(--ink-muted)] truncate">
                    {isHi ? 'धूप में साफ दिखने वाला स्क्रीन' : 'High-contrast outdoor display'}
                  </span>
                </span>
              </span>
              <SpringSwitch checked={sunlightMode} />
            </button>
          )}
        </section>
      </div>

      {/* Group 2: Security */}
      <div>
        <InsetSectionLabel>{copy.security}</InsetSectionLabel>
        <section className="ios27-inset-group rounded-[24px] divide-y divide-[var(--glass-border)] overflow-hidden">
          <button
            type="button"
            onClick={() => {
              haptics.tap();
              setSheetError('');
              setPinInput('');
              setActiveSheet('security');
            }}
            className="w-full min-h-[54px] px-4 flex items-center justify-between gap-3 text-left hover:bg-[var(--surface-subtle)]/50 transition"
          >
            <span className="flex items-center gap-3 min-w-0">
              <span className="w-8 h-8 rounded-[9px] bg-[var(--surface-subtle)] border border-[var(--glass-border)] text-[var(--ink)] flex items-center justify-center shrink-0">
                <Lock className="w-4 h-4" />
              </span>
              <span className="text-sm font-semibold text-[var(--ink)] truncate">
                {isHi ? 'ऐप लॉक' : 'App Lock'}
              </span>
            </span>
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--ink-muted)] shrink-0">
              <span className={appLockPin ? 'text-[var(--debit-green)]' : ''}>
                {securityRightValue}
              </span>
              <ChevronRight className="w-4 h-4 shrink-0" />
            </span>
          </button>

          {onTogglePrivacyCurtain && (
            <button
              type="button"
              role="switch"
              aria-checked={privacyCurtainEnabled}
              onPointerDown={(e) => haptics.pointerSelect(e)}
              onClick={(e) => {
                const next = !privacyCurtainEnabled;
                haptics.clickFallbackSelect(e.detail);
                onTogglePrivacyCurtain(next);
                flash(
                  isHi
                    ? next
                      ? 'प्राइवेसी स्क्रीन चालू'
                      : 'प्राइवेसी स्क्रीन बंद'
                    : next
                      ? 'Privacy Curtain on'
                      : 'Privacy Curtain off'
                );
              }}
              className="w-full min-h-[54px] px-4 flex items-center justify-between gap-3 text-left"
            >
              <span className="flex items-center gap-3 min-w-0">
                <span className="w-8 h-8 rounded-[9px] bg-[var(--surface-subtle)] border border-[var(--glass-border)] text-[var(--ink)] flex items-center justify-center shrink-0">
                  <EyeOff className="w-4 h-4" strokeWidth={1.6} />
                </span>
                <span className="text-sm font-semibold text-[var(--ink)] truncate">
                  {isHi ? 'प्राइवेसी स्क्रीन' : 'Privacy Curtain'}
                </span>
              </span>
              <SpringSwitch checked={privacyCurtainEnabled} />
            </button>
          )}
        </section>
      </div>

      {/* Group 3: Backup & Data */}
      <div>
        <div className="flex items-center justify-between gap-2 px-2 pb-1.5">
          <p className="text-xs font-bold text-[var(--ink-muted)]">{copy.backup}</p>
          <p className="text-[11px] font-bold text-[var(--ink-muted)] font-tabular truncate">
            {lastBackupLabel}
          </p>
        </div>
        <section className="ios27-inset-group rounded-[24px] divide-y divide-[var(--glass-border)] overflow-hidden">
          <button
            type="button"
            onClick={() => {
              haptics.tap();
              setSheetError('');
              setActiveSheet('backup');
            }}
            className="w-full min-h-[54px] px-4 flex items-center justify-between gap-3 text-left hover:bg-[var(--surface-subtle)]/50 transition"
          >
            <span className="flex items-center gap-3 min-w-0">
              <span className="w-8 h-8 rounded-[9px] bg-[var(--surface-subtle)] border border-[var(--glass-border)] text-[var(--ink)] flex items-center justify-center shrink-0">
                <ShieldCheck className="w-4 h-4" />
              </span>
              <span className="min-w-0">
                <span className="block text-sm font-semibold text-[var(--ink)] truncate">
                  {isHi ? 'Gmail बैकअप और रिस्टोर' : 'Gmail Backup & Restore'}
                </span>
                <span className="block text-[11px] text-[var(--ink-muted)] truncate">
                  {isBackupSignedIn
                    ? maskedIdentity || (isHi ? 'जुड़ा हुआ' : 'Connected')
                    : isHi
                      ? 'ऐप हटने पर डेटा वापस पाने के लिए जोड़ें'
                      : 'Keep a safe copy in your Gmail'}
                </span>
              </span>
            </span>
            <ChevronRight className="w-4 h-4 text-[var(--ink-muted)] shrink-0" />
          </button>

          {onExportCompletePdf && (
            <button
              type="button"
              disabled={busyAction === 'export-pdf'}
              onClick={() => {
                haptics.tap();
                void runSafely(
                  'export-pdf',
                  async () => {
                    await onExportCompletePdf();
                    setLastBackupAtIso(recordLastBackupAt());
                  },
                  isHi ? 'PDF स्टेटमेंट डाउनलोड हो गया' : 'Standard A4 PDF downloaded'
                );
              }}
              className="w-full min-h-[54px] px-4 flex items-center justify-between gap-3 text-left hover:bg-[var(--surface-subtle)]/50 transition disabled:opacity-60"
            >
              <span className="flex items-center gap-3 min-w-0">
                <span className="w-8 h-8 rounded-[9px] bg-[var(--surface-subtle)] border border-[var(--glass-border)] text-[var(--ink)] flex items-center justify-center shrink-0">
                  <FileText className="w-4 h-4" />
                </span>
                <span className="min-w-0">
                  <span className="block text-sm font-semibold text-[var(--ink)] truncate">
                    {busyAction === 'export-pdf'
                      ? isHi
                        ? 'PDF बन रही है...'
                        : 'Generating PDF...'
                      : isHi
                        ? 'पूरा बही-खाता PDF रिपोर्ट'
                        : 'Complete Bahi PDF Report'}
                  </span>
                  <span className="block text-[11px] text-[var(--ink-muted)] truncate">
                    {fyLabel || (isHi ? 'चालू वित्त वर्ष' : 'Current Financial Year')}
                  </span>
                </span>
              </span>
              <ChevronRight className="w-4 h-4 text-[var(--ink-muted)] shrink-0" />
            </button>
          )}

          {onExportInterestPdf && (isPersonal || (diagnostics?.loansCount || 0) > 0) && (
            <button
              type="button"
              disabled={busyAction === 'export-byaj-pdf'}
              onClick={() => {
                haptics.tap();
                void runSafely(
                  'export-byaj-pdf',
                  async () => {
                    await onExportInterestPdf();
                  },
                  isHi ? 'ब्याज PDF डाउनलोड हो गई' : 'Byaj Khata PDF downloaded'
                );
              }}
              className="w-full min-h-[54px] px-4 flex items-center justify-between gap-3 text-left hover:bg-[var(--surface-subtle)]/50 transition disabled:opacity-60"
            >
              <span className="flex items-center gap-3 min-w-0">
                <span className="w-8 h-8 rounded-[9px] bg-[var(--surface-subtle)] border border-[var(--glass-border)] text-[var(--ink)] flex items-center justify-center shrink-0">
                  <FileText className="w-4 h-4" />
                </span>
                <span className="min-w-0">
                  <span className="block text-sm font-semibold text-[var(--ink)] truncate">
                    {busyAction === 'export-byaj-pdf'
                      ? isHi
                        ? 'ब्याज PDF बन रही है...'
                        : 'Generating Byaj PDF...'
                      : isHi
                        ? 'ब्याज खाता PDF स्टेटमेंट'
                        : 'Byaj Khata PDF Statement'}
                  </span>
                  <span className="block text-[11px] text-[var(--ink-muted)] truncate">
                    {isHi ? 'उधार व ब्याज का पूरा ब्योरा' : 'Lent & Borrowed A4 Interest Report'}
                  </span>
                </span>
              </span>
              <ChevronRight className="w-4 h-4 text-[var(--ink-muted)] shrink-0" />
            </button>
          )}

          <button
            type="button"
            disabled={busyAction === 'export-csv'}
            onClick={() => {
              haptics.tap();
              void runSafely(
                'export-csv',
                async () => {
                  await onExportCsv();
                  setLastBackupAtIso(recordLastBackupAt());
                },
                isHi ? 'CSV सेव हो गई' : 'CSV exported'
              );
            }}
            className="w-full min-h-[54px] px-4 flex items-center justify-between gap-3 text-left hover:bg-[var(--surface-subtle)]/50 transition disabled:opacity-60"
          >
            <span className="flex items-center gap-3 min-w-0">
              <span className="w-8 h-8 rounded-[9px] bg-[var(--surface-subtle)] border border-[var(--glass-border)] text-[var(--ink)] flex items-center justify-center shrink-0">
                <FileSpreadsheet className="w-4 h-4" />
              </span>
              <span className="text-sm font-semibold text-[var(--ink)] truncate">
                {busyAction === 'export-csv'
                  ? isHi
                    ? 'CSV बन रही है...'
                    : 'Exporting CSV...'
                  : isHi
                    ? 'CSV रिपोर्ट'
                    : 'Export CSV'}
              </span>
            </span>
            <ChevronRight className="w-4 h-4 text-[var(--ink-muted)] shrink-0" />
          </button>
        </section>
      </div>

      {/* Group 4: Help */}
      <div>
        <InsetSectionLabel>{isHi ? 'मदद' : 'Help'}</InsetSectionLabel>
        <section className="ios27-inset-group rounded-[24px] divide-y divide-[var(--glass-border)] overflow-hidden">
          {onOpenHelp && (
            <button
              type="button"
              onClick={() => {
                haptics.tap();
                onOpenHelp();
              }}
              className="w-full min-h-[54px] px-4 flex items-center justify-between gap-3 text-left hover:bg-[var(--surface-subtle)]/50 transition"
            >
              <span className="flex items-center gap-3 min-w-0">
                <span className="w-8 h-8 rounded-[9px] bg-[var(--surface-subtle)] border border-[var(--glass-border)] text-[var(--ink)] flex items-center justify-center shrink-0">
                  <HelpCircle className="w-4 h-4" />
                </span>
                <span className="text-sm font-semibold text-[var(--ink)] truncate">
                  {isHi ? 'मदद और गाइड' : 'Help & Voice Examples'}
                </span>
              </span>
              <ChevronRight className="w-4 h-4 text-[var(--ink-muted)] shrink-0" />
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              haptics.tap();
              setSheetError('');
              setActiveSheet('support');
            }}
            className="w-full min-h-[54px] px-4 flex items-center justify-between gap-3 text-left hover:bg-[var(--surface-subtle)]/50 transition"
          >
            <span className="flex items-center gap-3 min-w-0">
              <span className="w-8 h-8 rounded-[9px] bg-[var(--surface-subtle)] border border-[var(--glass-border)] text-[var(--ink)] flex items-center justify-center shrink-0">
                <MessageCircle className="w-4 h-4" />
              </span>
              <span className="text-sm font-semibold text-[var(--ink)] truncate">
                {isHi ? 'सपोर्ट' : 'Support'}
              </span>
            </span>
            <ChevronRight className="w-4 h-4 text-[var(--ink-muted)] shrink-0" />
          </button>

          <button
            type="button"
            onClick={() => {
              haptics.tap();
              setSelfTestCopied(false);
              setSelfTestResult(runCalcSelfTestSuite());
              setActiveSheet('self-test');
            }}
            className="w-full min-h-[54px] px-4 flex items-center justify-between gap-3 text-left hover:bg-[var(--surface-subtle)]/50 transition"
          >
            <span className="flex items-center gap-3 min-w-0">
              <span className="w-8 h-8 rounded-[9px] bg-[var(--surface-subtle)] border border-[var(--glass-border)] text-[var(--ink)] flex items-center justify-center shrink-0">
                <Activity className="w-4 h-4" />
              </span>
              <span className="min-w-0">
                <span className="block text-sm font-semibold text-[var(--ink)] truncate">
                  {isHi ? 'गणना स्व-जांच (Self-Test)' : 'Self-Test'}
                </span>
                <span className="block text-[11px] text-[var(--ink-muted)] truncate">
                  {isHi
                    ? 'गोल्डन टेस्ट, इनवैरिएंट व 1,000 रैंडम जांच चलाएं'
                    : 'Run G1-G10, edge checks, invariants & 1,000 random scenarios'}
                </span>
              </span>
            </span>
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--ink-muted)] shrink-0">
              {selfTestResult && (
                <span
                  className={
                    selfTestResult.failedCount === 0
                      ? 'text-[var(--debit-green)]'
                      : 'text-[var(--credit-red)]'
                  }
                >
                  {selfTestResult.passedCount}/{selfTestResult.totalTests}
                </span>
              )}
              <ChevronRight className="w-4 h-4 text-[var(--ink-muted)] shrink-0" />
            </span>
          </button>

          <div className="w-full min-h-[54px] px-4 flex items-center justify-between gap-3">
            <span className="flex items-center gap-3 min-w-0">
              <span className="w-8 h-8 rounded-[9px] bg-[var(--surface-subtle)] border border-[var(--glass-border)] text-[var(--ink)] flex items-center justify-center shrink-0">
                <FileText className="w-4 h-4" />
              </span>
              <span className="text-sm font-semibold text-[var(--ink)] flex items-center gap-1.5 flex-wrap">
                {onOpenLegal ? (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        haptics.tap();
                        onOpenLegal('privacy');
                      }}
                      className="min-h-[44px] inline-flex items-center px-1 hover:underline font-semibold text-[var(--ink)]"
                    >
                      {isHi ? 'गोपनीयता' : 'Privacy Policy'}
                    </button>
                    <span className="text-[var(--ink-muted)]">·</span>
                    <button
                      type="button"
                      onClick={() => {
                        haptics.tap();
                        onOpenLegal('terms');
                      }}
                      className="min-h-[44px] inline-flex items-center px-1 hover:underline font-semibold text-[var(--ink)]"
                    >
                      {isHi ? 'शर्तें' : 'Terms'}
                    </button>
                  </>
                ) : (
                  <>
                    <Link href="/privacy" className="min-h-[44px] inline-flex items-center px-1 hover:underline">
                      {isHi ? 'गोपनीयता' : 'Privacy'}
                    </Link>
                    <span className="text-[var(--ink-muted)]">·</span>
                    <Link href="/terms" className="min-h-[44px] inline-flex items-center px-1 hover:underline">
                      {isHi ? 'शर्तें' : 'Terms'}
                    </Link>
                  </>
                )}
              </span>
            </span>
            <span className="text-xs font-bold text-[var(--ink-muted)] font-tabular shrink-0">
              v1.0.0
            </span>
          </div>
        </section>
      </div>

      {/* PWA Install Shortcut (if browser supports prompt) */}
      <div className="px-1 flex justify-end">
        <PWAInstallButton compact />
      </div>

      {/* Isolated Danger Zone */}
      <div className="pt-4">
        <p className="px-2 pb-1.5 text-xs font-bold text-[var(--credit-red)]">
          {isHi ? 'डेटा हटाएं' : 'Danger Zone'}
        </p>
        <section className="rounded-[24px] border border-[var(--credit-red)]/25 bg-[var(--credit-tint)]/20 divide-y divide-[var(--credit-red)]/15 overflow-hidden">
          <button
            type="button"
            onClick={() => {
              haptics.tap();
              setSheetError('');
              setDangerConfirmInput('');
              setActiveSheet('clear-data');
            }}
            className="w-full min-h-[54px] px-4 flex items-center justify-between gap-3 text-left hover:bg-[var(--credit-tint)]/40 transition"
          >
            <span className="flex items-center gap-3 min-w-0">
              <span className="w-8 h-8 rounded-[9px] bg-[var(--surface-subtle)] border border-[var(--credit-red)]/30 text-[var(--credit-red)] flex items-center justify-center shrink-0">
                <Trash2 className="w-4 h-4" />
              </span>
              <span className="text-sm font-semibold text-[var(--credit-red)] truncate">
                {isHi
                  ? isAgriculture
                    ? 'खेत डेटा साफ करें'
                    : 'खाता डेटा साफ करें'
                  : isPersonal
                    ? 'Reset Personal Data'
                    : isAgriculture
                      ? 'Reset Farm Data'
                      : 'Reset Account Data'}
              </span>
            </span>
            <ChevronRight className="w-4 h-4 text-[var(--credit-red)] shrink-0" />
          </button>

          <button
            type="button"
            onClick={() => {
              haptics.tap();
              setSheetError('');
              setDangerConfirmInput('');
              setActiveSheet('delete-account');
            }}
            className="w-full min-h-[54px] px-4 flex items-center justify-between gap-3 text-left hover:bg-[var(--credit-tint)]/40 transition"
          >
            <span className="flex items-center gap-3 min-w-0">
              <span className="w-8 h-8 rounded-[9px] bg-[var(--surface-subtle)] border border-[var(--credit-red)]/30 text-[var(--credit-red)] flex items-center justify-center shrink-0">
                <AlertTriangle className="w-4 h-4" />
              </span>
              <span className="text-sm font-semibold text-[var(--credit-red)] truncate">
                {isHi ? 'पूरा डेटा हटाएं' : 'Delete All Data'}
              </span>
            </span>
            <ChevronRight className="w-4 h-4 text-[var(--credit-red)] shrink-0" />
          </button>
        </section>
      </div>

      {/* Sheet 1: Gmail Backup Account */}
      <DetentSheetOverlay
        open={activeSheet === 'account'}
        onClose={() => setActiveSheet(null)}
        title={isHi ? 'Gmail बैकअप खाता' : 'Gmail Backup Account'}
        subtitle={maskedIdentity || displayShopName}
        initialDetent="peek"
        allowDetentToggle={false}
      >
        <div className="space-y-4">
          {onGetRecoveryKey && (
            <div className="rounded-2xl bg-[var(--app-bg)] p-3.5 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-extrabold text-[var(--ink)]">
                    {isHi ? 'सुरक्षा कुंजी' : 'Device Recovery Key'}
                  </p>
                  <p className="text-[11px] text-[var(--ink-muted)]">
                    {isHi
                      ? 'आपातकालीन बैकअप रिकवरी के लिए सेव करें'
                      : 'Save privately for offline recovery'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    haptics.tap();
                    const key = recoveryKeyValue || (await onGetRecoveryKey());
                    setRecoveryKeyValue(key);
                    const copied = await copyTextNatively(key);
                    if (copied) {
                      setRecoveryCopied(true);
                      setTimeout(() => setRecoveryCopied(false), 2500);
                    }
                  }}
                  className="min-h-[44px] px-3.5 rounded-xl bg-[var(--brand)] text-[var(--brand-fg)] text-xs font-extrabold inline-flex items-center gap-1.5 shrink-0 active:scale-95 transition"
                >
                  {recoveryCopied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>
                    {recoveryCopied
                      ? isHi
                        ? 'कॉपी'
                        : 'Copied'
                      : recoveryKeyValue
                        ? isHi
                          ? 'कॉपी'
                          : 'Copy'
                        : isHi
                          ? 'दिखाएं'
                          : 'Reveal'}
                  </span>
                </button>
              </div>
              {recoveryKeyValue && (
                <p className="rounded-xl bg-[var(--surface)] px-3 py-2 text-[11px] font-mono font-bold text-[var(--ink)] break-all select-all">
                  {recoveryKeyValue}
                </p>
              )}
            </div>
          )}

          {sheetError && <p className="text-xs font-bold text-[var(--credit-red)]">{sheetError}</p>}

          {isBackupSignedIn && (
            <button
              type="button"
              onClick={() =>
                void runSafely(
                  'logout',
                  onLogout,
                  isHi ? 'Gmail लॉग आउट हो गया' : 'Disconnected Gmail backup',
                  true
                )
              }
              className="w-full min-h-[48px] rounded-2xl bg-[var(--credit-tint)] text-[var(--credit-red)] text-sm font-extrabold inline-flex items-center justify-center gap-2 active:scale-[0.98] transition"
            >
              <LogOut className="w-4 h-4" />
              <span>{isHi ? 'Gmail लॉग आउट' : 'Sign Out Gmail'}</span>
            </button>
          )}
        </div>
      </DetentSheetOverlay>

      {/* Sheet 2: App Lock (Passcode, Auto-Lock, Scrambled Pad, Biometrics) */}
      <DetentSheetOverlay
        open={activeSheet === 'security'}
        onClose={() => setActiveSheet(null)}
        title={isHi ? 'ऐप लॉक' : 'App Lock'}
        subtitle={
          appLockPin
            ? isHi
              ? 'पिन चालू है'
              : 'Passcode Active'
            : isHi
              ? 'पिन बंद है'
              : 'Passcode Off'
        }
        initialDetent="peek"
        allowDetentToggle={false}
      >
        <div className="space-y-4">
          <div className="space-y-2">
            <label className="block text-xs font-bold text-[var(--ink-muted)]">
              {isHi ? '4 अंकों का ऐप पिन' : '4-Digit App Passcode'}
            </label>
            <input
              type="password"
              inputMode="numeric"
              maxLength={4}
              value={pinInput}
              onChange={(e) => setPinInput(e.target.value.replace(/\D/g, '').slice(0, 4))}
              placeholder={
                appLockPin
                  ? isHi
                    ? 'नया 4 अंकों का पिन लिखें'
                    : 'Enter new 4-digit PIN'
                  : isHi
                    ? 'जैसे 1234'
                    : 'e.g. 1234'
              }
              className="w-full min-h-[50px] rounded-2xl bg-[var(--surface-subtle)] px-4 text-center text-base sm:text-2xl font-extrabold font-tabular tracking-wider sm:tracking-[0.3em] text-[var(--ink)] outline-none focus:ring-2 focus:ring-[var(--brand-accent)] whitespace-nowrap overflow-hidden text-ellipsis"
            />
            <div className="flex gap-2">
              <button
                type="button"
                disabled={busyAction === 'pin'}
                onClick={() => {
                  if (pinInput.length !== 4) {
                    setSheetError(
                      isHi ? 'पिन ठीक 4 अंकों का होना चाहिए।' : 'PIN must be exactly 4 digits.'
                    );
                    return;
                  }
                  void runSafely(
                    'pin',
                    async () => {
                      await onSavePin(pinInput);
                      setPinInput('');
                    },
                    isHi ? '4 अंकों का पिन सहेजा गया' : '4-Digit PIN saved',
                    true
                  );
                }}
                className="flex-1 min-h-[46px] rounded-2xl bg-[var(--brand)] text-[var(--brand-fg)] font-extrabold text-sm tactile-key-primary disabled:opacity-60"
              >
                {busyAction === 'pin'
                  ? isHi
                    ? 'सहेजा जा रहा...'
                    : 'Saving...'
                  : appLockPin
                    ? isHi
                      ? 'पिन बदलें'
                      : 'Update PIN'
                    : isHi
                      ? 'पिन चालू करें'
                      : 'Enable PIN'}
              </button>
              {appLockPin && (
                <button
                  type="button"
                  disabled={busyAction === 'pin'}
                  onClick={() =>
                    void runSafely(
                      'pin',
                      async () => {
                        await onSavePin('');
                        setPinInput('');
                      },
                      isHi ? 'ऐप पिन बंद हो गया' : 'App PIN disabled',
                      true
                    )
                  }
                  className="min-h-[46px] px-4 rounded-2xl bg-[var(--credit-tint)] text-[var(--credit-red)] font-extrabold text-xs"
                >
                  {isHi ? 'बंद करें' : 'Turn Off'}
                </button>
              )}
            </div>
          </div>

          {onChangeAutoLockSeconds && (
            <div className="space-y-2 pt-2 border-t border-[var(--surface-border)]">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-2 text-xs font-bold text-[var(--ink)]">
                  <Timer className="w-3.5 h-3.5 text-[var(--ink)]" />
                  <span>{isHi ? 'ऑटो लॉक समय' : 'Idle Auto-Lock'}</span>
                </span>
                <span className="text-[11px] font-semibold text-[var(--ink-muted)]">
                  {appLockPin ? autoLockLabel : isHi ? 'पिन जरूरी' : 'Requires PIN'}
                </span>
              </div>
              <div className="grid grid-cols-4 gap-1.5 rounded-2xl liquid-glass p-1">
                {(
                  [
                    { sec: 0, label: isHi ? 'बंद' : 'Off' },
                    { sec: 60, label: isHi ? '1 मि' : '1m' },
                    { sec: 300, label: isHi ? '5 मि' : '5m' },
                    { sec: 900, label: isHi ? '15 मि' : '15m' },
                  ] as const
                ).map((opt) => {
                  const selected = autoLockSeconds === opt.sec;
                  return (
                    <button
                      key={opt.sec}
                      type="button"
                      onPointerDown={(e) => haptics.pointerSelect(e)}
                      onClick={(e) => {
                        haptics.clickFallbackSelect(e.detail);
                        onChangeAutoLockSeconds(opt.sec);
                        flash(
                          opt.sec === 0
                            ? isHi
                              ? 'ऑटो लॉक बंद'
                              : 'Auto-lock off'
                            : isHi
                              ? `ऑटो लॉक ${opt.label}`
                              : `Auto-lock ${opt.label}`
                        );
                      }}
                      className={`min-h-[44px] rounded-xl text-xs font-extrabold transition ${
                        selected
                          ? 'bg-[var(--surface)] text-[var(--ink)] shadow-xs border border-[var(--glass-border)]'
                          : 'text-[var(--ink-muted)]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Anti-Peep Scrambled PIN Pad */}
          <button
            type="button"
            role="switch"
            aria-checked={scramblePinPad}
            onPointerDown={(e) => haptics.pointerTap(e)}
            onClick={(e) => {
              const next = setScramblePinPadEnabled(!scramblePinPad);
              setScramblePinPadState(next);
              haptics.clickFallbackTap(e.detail);
              flash(
                next
                  ? isHi
                    ? 'सुरक्षित कीपैड चालू'
                    : 'Anti-peep keypad on'
                  : isHi
                    ? 'सामान्य कीपैड'
                    : 'Standard keypad'
              );
            }}
            className="w-full pt-3 border-t border-[var(--surface-border)] flex items-center justify-between gap-3 text-left"
          >
            <span className="flex items-center gap-2.5 min-w-0">
              <Shuffle className="w-4 h-4 text-[var(--ink)] shrink-0" />
              <span className="min-w-0">
                <span className="block text-sm font-bold text-[var(--ink)]">
                  {isHi ? 'बदलने वाला कीपैड' : 'Scrambled Keypad'}
                </span>
                <span className="block text-[11px] text-[var(--ink-muted)]">
                  {isHi
                    ? 'लॉक स्क्रीन पर अंक हर बार बदलकर दिखेंगे'
                    : 'Shuffle digits on lock screen to prevent shoulder surfing'}
                </span>
              </span>
            </span>
            <SpringSwitch checked={scramblePinPad} />
          </button>

          {webAuthnSupported && onTogglePasskey && (
            <button
              type="button"
              role="switch"
              aria-checked={passkeyEnabled}
              disabled={busyAction === 'passkey'}
              onPointerDown={(e) => {
                if (busyAction !== 'passkey') haptics.pointerTap(e);
              }}
              onClick={() =>
                void runSafely(
                  'passkey',
                  async () => {
                    await onTogglePasskey(!passkeyEnabled);
                  },
                  passkeyEnabled
                    ? isHi
                      ? 'बायोमेट्रिक लॉक हटाया गया'
                      : 'Biometric Passkey removed'
                    : isHi
                      ? 'बायोमेट्रिक लॉक चालू'
                      : 'Biometric Passkey enabled'
                )
              }
              className="w-full pt-3 border-t border-[var(--surface-border)] flex items-center justify-between gap-3 text-left disabled:opacity-60"
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <Fingerprint className="w-4 h-4 text-[var(--ink)] shrink-0" />
                <span className="text-sm font-bold text-[var(--ink)]">
                  {isHi ? 'फिंगरप्रिंट / फेस अनलॉक' : 'Fingerprint / Face Unlock'}
                </span>
              </span>
              <SpringSwitch checked={passkeyEnabled} />
            </button>
          )}

          {sheetError && <p className="text-xs font-bold text-[var(--credit-red)]">{sheetError}</p>}
        </div>
      </DetentSheetOverlay>

      {/* Sheet 3: Backup & Restore (Gmail Backup primary, file export/import secondary) */}
      <DetentSheetOverlay
        open={activeSheet === 'backup'}
        onClose={() => setActiveSheet(null)}
        title={isHi ? 'बैकअप और रिस्टोर' : 'Backup & Restore'}
        subtitle={lastBackupLabel}
        initialDetent="peek"
        allowDetentToggle={false}
      >
        <div className="space-y-4">
          {typeof navigator !== 'undefined' && navigator.onLine === false && (
            <div
              role="status"
              className="rounded-xl bg-[var(--alert-tint)] px-3.5 py-2.5 text-xs font-bold text-[var(--alert-amber)] flex items-center gap-2"
            >
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>
                {isHi
                  ? 'आप ऑफलाइन हैं — Gmail बैकअप के लिए इंटरनेट आवश्यक है। नीचे ऑफलाइन फाइल सेव कर सकते हैं।'
                  : 'You are offline — internet is needed for Gmail sync. You can still save an offline backup file below.'}
              </span>
            </div>
          )}

          <div className="rounded-xl bg-[var(--surface-subtle)] px-3.5 py-2.5 flex items-center justify-between text-xs">
            <span className="font-semibold text-[var(--ink-muted)]">
              {isHi ? 'स्थिति' : 'Status'}
            </span>
            <span className="font-bold text-[var(--ink)] font-tabular">{lastBackupLabel}</span>
          </div>

          {/* Primary Automatic Gmail Backup Controls */}
          <div className="rounded-2xl bg-[var(--brand-tint)] p-4 space-y-3 border border-[var(--glass-border)]">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-extrabold text-[var(--ink)]">
                {isHi ? 'Gmail बैकअप' : 'Gmail Backup'}
              </span>
              {isBackupSignedIn && maskedIdentity && (
                <span className="text-[11px] font-bold text-[var(--brand-accent)] truncate">
                  {maskedIdentity}
                </span>
              )}
            </div>

            {isBackupSignedIn ? (
              <div className="space-y-2">
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={backupBusy}
                    onClick={() => {
                      haptics.tap();
                      setActiveSheet(null);
                      onBackupNow?.();
                    }}
                    className="min-h-[46px] rounded-xl bg-[var(--brand)] text-[var(--brand-fg)] font-extrabold text-xs inline-flex items-center justify-center gap-1.5 tactile-key-primary disabled:opacity-50"
                  >
                    <ShieldCheck className="w-4 h-4" />
                    <span>{isHi ? 'अभी बैकअप लें' : 'Back Up Now'}</span>
                  </button>
                  <button
                    type="button"
                    disabled={backupBusy}
                    onClick={() => {
                      haptics.tap();
                      setActiveSheet(null);
                      onRestoreBackup?.();
                    }}
                    className="min-h-[46px] rounded-xl bg-[var(--surface)] border border-[var(--glass-border)] text-[var(--ink)] font-extrabold text-xs inline-flex items-center justify-center gap-1.5 disabled:opacity-50"
                  >
                    <RefreshCw className="w-4 h-4" />
                    <span>{isHi ? 'बैकअप वापस लाएं' : 'Restore Backup'}</span>
                  </button>
                </div>
                {hasRemoteBackup && onDeleteRemoteBackup && (
                  <button
                    type="button"
                    disabled={backupBusy}
                    onClick={() => {
                      haptics.tap();
                      setActiveSheet(null);
                      onDeleteRemoteBackup();
                    }}
                    className="w-full min-h-[40px] rounded-xl text-[var(--credit-red)] text-xs font-bold hover:bg-[var(--credit-tint)] transition"
                  >
                    {isHi ? 'सेव किया गया बैकअप हटाएं' : 'Delete Saved Backup'}
                  </button>
                )}
              </div>
            ) : (
              <button
                type="button"
                onClick={() => {
                  haptics.tap();
                  setActiveSheet(null);
                  onOpenCloudSync?.();
                }}
                className="w-full min-h-[46px] rounded-xl bg-[var(--brand)] text-[var(--brand-fg)] font-extrabold text-xs inline-flex items-center justify-center gap-2 tactile-key-primary"
              >
                <ShieldCheck className="w-4 h-4" />
                <span>{isHi ? 'Gmail बैकअप जोड़ें' : 'Connect Gmail Backup'}</span>
              </button>
            )}
          </div>

          <div className="pt-2 border-t border-[var(--glass-border)] space-y-2.5">
            <p className="text-xs font-bold text-[var(--ink-muted)]">
              {isHi ? 'ऑफलाइन बैकअप फाइल' : 'Device Backup File'}
            </p>
            <button
              type="button"
              disabled={busyAction === 'export-json'}
              onClick={() => {
                haptics.tap();
                void runSafely(
                  'export-json',
                  async () => {
                    await onExportJson();
                    setLastBackupAtIso(recordLastBackupAt());
                  },
                  isHi ? 'बैकअप फाइल सेव हो गई' : 'Backup file saved',
                  true
                );
              }}
              className="w-full min-h-[46px] rounded-2xl bg-[var(--surface-subtle)] text-[var(--ink)] font-extrabold text-xs inline-flex items-center justify-center gap-2 disabled:opacity-60"
            >
              <Download className="w-4 h-4" />
              <span>
                {busyAction === 'export-json'
                  ? isHi
                    ? 'बैकअप बन रहा है...'
                    : 'Saving Backup...'
                  : isHi
                    ? 'बैकअप फाइल सेव करें'
                    : 'Export Backup File'}
              </span>
            </button>

            <div className="grid grid-cols-2 gap-1.5 rounded-2xl liquid-glass p-1">
              {(
                [
                  { id: 'merge', label: isHi ? 'मौजूदा में जोड़ें' : 'Merge with Current' },
                  { id: 'replace', label: isHi ? 'डेटा बदलें' : 'Replace Current' },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => {
                    haptics.tap();
                    setRestoreMode(m.id);
                  }}
                  className={`min-h-[40px] px-2 rounded-xl text-[11px] sm:text-xs leading-tight text-center font-extrabold transition ${
                    restoreMode === m.id
                      ? 'bg-[var(--surface)] text-[var(--ink)] shadow-xs border border-[var(--glass-border)]'
                      : 'text-[var(--ink-muted)]'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              disabled={busyAction === 'restore'}
              onClick={() => restoreRef.current?.click()}
              className="w-full min-h-[46px] rounded-2xl bg-[var(--surface-subtle)] text-[var(--ink)] font-extrabold text-xs inline-flex items-center justify-center gap-2 disabled:opacity-60"
            >
              <Upload className="w-4 h-4" />
              <span>
                {busyAction === 'restore'
                  ? isHi
                    ? 'लोड हो रहा...'
                    : 'Restoring...'
                  : isHi
                    ? 'बैकअप फाइल चुनें'
                    : 'Import Backup File'}
              </span>
            </button>
            <input
              ref={restoreRef}
              type="file"
              accept=".json,application/json,text/plain"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                e.target.value = '';
                if (!file) return;
                await runSafely(
                  'restore',
                  () => onRestoreJson(file, { mode: restoreMode }),
                  isHi ? 'बैकअप वापस आ गया' : `Backup restored (${restoreMode})`,
                  true
                );
              }}
              className="hidden"
            />
          </div>
          {sheetError && <p className="text-xs font-bold text-[var(--credit-red)]">{sheetError}</p>}
        </div>
      </DetentSheetOverlay>

      {/* Sheet 4: Mobile & UPI QR */}
      <DetentSheetOverlay
        open={activeSheet === 'payments'}
        onClose={() => setActiveSheet(null)}
        title={isHi ? 'UPI QR और मोबाइल' : 'UPI QR & Mobile'}
        subtitle={
          isHi
            ? isPersonal
              ? 'पेमेंट लिंक और कार्ड पर उपयोग होता है'
              : isAgriculture
                ? 'खरीदार पर्ची और पेमेंट लिंक पर उपयोग होता है'
                : 'रिमाइंडर पर्ची और जीएसटी बिल पर उपयोग होता है'
            : isPersonal
              ? 'Used on payment links and cards'
              : isAgriculture
                ? 'Used on farm buyer slips and payment links'
                : 'Used on reminder slips and GST bills'
        }
        initialDetent="peek"
        allowDetentToggle={false}
      >
        <div className="space-y-4">
          <div className="space-y-1.5">
            <label className="block text-xs font-bold text-[var(--ink-muted)]">
              {isHi
                ? isPersonal
                  ? 'आपका मोबाइल नंबर'
                  : isAgriculture
                    ? 'किसान मोबाइल नंबर'
                    : 'दुकान मोबाइल नंबर'
                : isPersonal
                  ? 'Your Mobile Number'
                  : isAgriculture
                    ? 'Farmer Mobile Number'
                    : 'Shop Mobile Number'}
            </label>
            <div className="flex gap-2 min-w-0">
              <input
                type="tel"
                maxLength={14}
                value={phoneInput}
                onChange={(e) => setPhoneInput(normalizeIndianPhoneInput(e.target.value))}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    if (phoneInput && !isValidIndianMobile(phoneInput)) {
                      setSheetError(
                        isHi
                          ? 'सही 10 अंकों का मोबाइल नंबर लिखें।'
                          : 'Enter a valid 10-digit Indian mobile number.'
                      );
                      return;
                    }
                    void runSafely(
                      'mobile',
                      () => onSaveMobile(phoneInput),
                      isHi ? 'मोबाइल नंबर अपडेट हुआ' : 'Mobile number updated'
                    );
                  }
                }}
                placeholder={isHi ? '10 अंकों का मोबाइल नंबर लिखें' : 'Enter 10-digit mobile'}
                className="flex-1 min-w-0 min-h-[46px] rounded-xl bg-[var(--surface-subtle)] px-3.5 text-sm font-bold font-tabular text-[var(--ink)] outline-none focus:ring-2 focus:ring-[var(--brand-accent)]"
              />
              <button
                type="button"
                disabled={busyAction === 'mobile'}
                onClick={() => {
                  if (phoneInput && !isValidIndianMobile(phoneInput)) {
                    setSheetError(
                      isHi
                        ? 'सही 10 अंकों का मोबाइल नंबर लिखें।'
                        : 'Enter a valid 10-digit Indian mobile number.'
                    );
                    return;
                  }
                  void runSafely(
                    'mobile',
                    () => onSaveMobile(phoneInput),
                    isHi ? 'मोबाइल नंबर अपडेट हुआ' : 'Mobile number updated'
                  );
                }}
                className="min-h-[46px] px-4 rounded-xl bg-[var(--brand)] text-[var(--brand-fg)] text-xs font-bold shrink-0"
              >
                {copy.save}
              </button>
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-bold text-[var(--ink-muted)]">
              {isHi
                ? 'UPI आईडी (VPA)'
                : isPersonal || isAgriculture
                  ? 'UPI ID (VPA)'
                  : 'Shop UPI ID (VPA)'}
            </label>
            <div className="flex gap-2 min-w-0">
              <input
                type="text"
                value={upiInput}
                onChange={(e) => setUpiInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    const clean = upiInput.trim();
                    if (!isValidUpiId(clean)) {
                      setSheetError(
                        isHi
                          ? 'सही UPI आईडी लिखें (जैसे name@okicici)'
                          : 'Invalid UPI ID format. Example: shopname@okicici'
                      );
                      return;
                    }
                    void runSafely(
                      'upi',
                      () => onSaveUpiId(clean),
                      isHi ? 'UPI आईडी सहेजी गई' : 'UPI ID saved',
                      true
                    );
                  }
                }}
                placeholder={isPersonal || isAgriculture ? 'yourname@okicici' : 'shopname@okicici'}
                className="flex-1 min-w-0 min-h-[46px] rounded-xl bg-[var(--surface-subtle)] px-3.5 text-sm font-bold text-[var(--ink)] outline-none focus:ring-2 focus:ring-[var(--brand-accent)]"
              />
              <button
                type="button"
                disabled={busyAction === 'upi'}
                onClick={() => {
                  const clean = upiInput.trim();
                  if (!isValidUpiId(clean)) {
                    setSheetError(
                      isHi
                        ? 'सही UPI आईडी लिखें (जैसे name@okicici)'
                        : 'Invalid UPI ID format. Example: shopname@okicici'
                    );
                    return;
                  }
                  void runSafely(
                    'upi',
                    () => onSaveUpiId(clean),
                    isHi ? 'UPI आईडी सहेजी गई' : 'UPI ID saved',
                    true
                  );
                }}
                className="min-h-[46px] px-4 rounded-xl bg-[var(--brand)] text-[var(--brand-fg)] text-xs font-bold inline-flex items-center gap-1 shrink-0"
              >
                <QrCode className="w-3.5 h-3.5" />
                <span>{isHi ? 'UPI सहेजें' : 'Save UPI'}</span>
              </button>
            </div>
          </div>

          {business.upiId && (
            <div className="rounded-2xl bg-[var(--app-bg)] p-4 flex items-center gap-4">
              <div className="p-2 bg-white rounded-xl shrink-0">
                <QRCodeSVG value={buildUpiUri(business.upiId, displayShopName)} size={72} />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-extrabold text-[var(--ink)] truncate">
                    {business.upiId}
                  </p>
                  <button
                    type="button"
                    onClick={async () => {
                      haptics.tap();
                      const ok = await copyTextNatively(business.upiId);
                      if (ok) {
                        setUpiCopied(true);
                        setTimeout(() => setUpiCopied(false), 2000);
                      }
                    }}
                    className="min-h-[30px] px-2.5 rounded-full bg-[var(--surface)] border border-[var(--glass-border)] text-[10px] font-bold text-[var(--ink)] inline-flex items-center gap-1 shrink-0 active:scale-95 transition"
                  >
                    {upiCopied ? <Check className="w-3 h-3 text-[var(--debit-green)]" /> : <Copy className="w-3 h-3" />}
                    <span>{upiCopied ? (isHi ? 'कॉपी' : 'Copied') : isHi ? 'कॉपी' : 'Copy'}</span>
                  </button>
                </div>
                <p className="text-[11px] text-[var(--ink-muted)] leading-snug mt-0.5">
                  {isHi
                    ? 'व्हाट्सएप रिमाइंडर और बिल पर अपने आप जुड़ेगा।'
                    : 'Included automatically on WhatsApp reminders & bills.'}
                </p>
              </div>
            </div>
          )}

          {sheetError && <p className="text-xs font-bold text-[var(--credit-red)]">{sheetError}</p>}
        </div>
      </DetentSheetOverlay>

      {/* Sheet 5: Support */}
      <DetentSheetOverlay
        open={activeSheet === 'support'}
        onClose={() => setActiveSheet(null)}
        title={isHi ? 'सपोर्ट' : 'Support'}
        subtitle={isHi ? 'Ucred सहायता' : 'Ucred Help Desk'}
        initialDetent="peek"
        allowDetentToggle={false}
      >
        <div className="space-y-3">
          <div className="rounded-2xl bg-[var(--surface-subtle)] p-4 space-y-2.5 text-xs">
            <div className="flex items-center justify-between gap-2">
              <p className="font-bold text-[var(--ink)] inline-flex items-center gap-1.5">
                <Activity className="w-3.5 h-3.5 text-[var(--debit-green)]" />
                <span>{isHi ? 'ऑन-डिवाइस सिस्टम जांच' : 'On-Device System Diagnostics'}</span>
              </p>
              <span className="px-2 py-0.5 rounded-full bg-[var(--surface)] border border-[var(--glass-border)] text-[10px] font-bold text-[var(--ink)] font-tabular">
                v1.0.0
              </span>
            </div>
            {diagnostics ? (
              <div className="grid grid-cols-2 gap-2 pt-1 font-tabular">
                <div className="rounded-xl bg-[var(--surface)] px-2.5 py-2 border border-[var(--glass-border)]">
                  <p className="text-[10px] text-[var(--ink-muted)]">{isHi ? 'वित्त वर्ष' : 'Active FY'}</p>
                  <p className="font-bold text-[var(--ink)] truncate">{fyLabel || 'Current FY'}</p>
                </div>
                <div className="rounded-xl bg-[var(--surface)] px-2.5 py-2 border border-[var(--glass-border)]">
                  <p className="text-[10px] text-[var(--ink-muted)]">{isHi ? 'कुल रिकॉर्ड' : 'Total Records'}</p>
                  <p className="font-bold text-[var(--ink)]">{diagnostics.totalRecords}</p>
                </div>
                <div className="rounded-xl bg-[var(--surface)] px-2.5 py-2 border border-[var(--glass-border)]">
                  <p className="text-[10px] text-[var(--ink-muted)]">{isHi ? 'पार्टियां / एंट्री' : 'Parties / Txns'}</p>
                  <p className="font-bold text-[var(--ink)]">
                    {diagnostics.partiesCount} / {diagnostics.transactionsCount}
                  </p>
                </div>
                <div className="rounded-xl bg-[var(--surface)] px-2.5 py-2 border border-[var(--glass-border)]">
                  <p className="text-[10px] text-[var(--ink-muted)]">{isHi ? 'ब्याज / खेती' : 'Byaj / Crops'}</p>
                  <p className="font-bold text-[var(--ink)]">
                    {diagnostics.loansCount} / {diagnostics.cropsCount}
                  </p>
                </div>
                <div className="rounded-xl bg-[var(--surface)] px-2.5 py-2 border border-[var(--glass-border)]">
                  <p className="text-[10px] text-[var(--ink-muted)]">{isHi ? 'मज़दूर / बिल' : 'Workers / Bills'}</p>
                  <p className="font-bold text-[var(--ink)]">
                    {diagnostics.workersCount} / {diagnostics.billsCount}
                  </p>
                </div>
                <div className="rounded-xl bg-[var(--surface)] px-2.5 py-2 border border-[var(--glass-border)]">
                  <p className="text-[10px] text-[var(--ink-muted)]">{isHi ? 'सुरक्षा' : 'Vault Encryption'}</p>
                  <p className="font-bold text-[var(--debit-green)] truncate">AES-256-GCM</p>
                </div>
              </div>
            ) : null}
            <p className="text-[11px] text-[var(--ink-muted)] leading-relaxed">
              {isHi
                ? `आखिरी बैकअप: ${lastBackupLabel} · सारा डेटा केवल आपके फोन में AES-256 से सुरक्षित है।`
                : `Last Backup: ${lastBackupLabel} · Stored encrypted privately on your device.`}
            </p>
          </div>

          {onOpenHelp && (
            <button
              type="button"
              onClick={() => {
                haptics.tap();
                setActiveSheet(null);
                onOpenHelp();
              }}
              className="w-full min-h-[46px] rounded-2xl bg-[var(--surface-subtle)] text-[var(--ink)] text-xs font-bold inline-flex items-center justify-center gap-2"
            >
              <HelpCircle className="w-4 h-4" />
              <span>{isHi ? 'आवाज़ से एंट्री गाइड' : 'Voice Commands & User Guide'}</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              haptics.tap();
              const diagLine = diagnostics
                ? `\nProfile: ${displayShopName}\nWorkspace: ${resolvedFocus}\nFY: ${fyLabel || 'Current'}\nRecords: ${diagnostics.totalRecords} (Parties ${diagnostics.partiesCount}, Txns ${diagnostics.transactionsCount}, Byaj ${diagnostics.loansCount}, Crops ${diagnostics.cropsCount}, Workers ${diagnostics.workersCount})\nLast Backup: ${lastBackupLabel}`
                : `\nProfile: ${displayShopName} · v1.0.0`;
              void openExternalNativeUrl(
                `https://wa.me/?text=${encodeURIComponent(
                  `Ucred Support Request (${displayShopName} · v1.0.0):${diagLine}\n\nIssue: `
                )}`
              );
            }}
            className="w-full min-h-[48px] rounded-2xl bg-[var(--brand)] text-[var(--brand-fg)] text-xs font-extrabold inline-flex items-center justify-center gap-2 tactile-key-primary"
          >
            <MessageCircle className="w-4 h-4" />
            <span>{isHi ? 'WhatsApp पर डायग्नोस्टिक्स भेजें' : 'Send Diagnostics via WhatsApp'}</span>
          </button>

          <Link
            href="/delete-account"
            className="block text-center text-xs font-semibold text-[var(--ink-muted)] hover:underline pt-1"
          >
            {isHi ? 'डेटा हटाने की नीति' : 'Data Deletion Policy'}
          </Link>
        </div>
      </DetentSheetOverlay>

      {/* Sheet 5b: Calculation Engine Self-Test */}
      <DetentSheetOverlay
        open={activeSheet === 'self-test'}
        onClose={() => setActiveSheet(null)}
        title={isHi ? 'गणना स्व-जांच (Self-Test)' : 'Calculation Self-Test'}
        subtitle={
          selfTestResult
            ? `${selfTestResult.passedCount}/${selfTestResult.totalTests} PASS · ${selfTestResult.randomPassedCount}/${selfTestResult.randomScenarioCount} random · ${selfTestResult.durationMs}ms`
            : isHi
              ? 'ब्याज गणना जांच'
              : 'Engine verification suite'
        }
        initialDetent="full"
        maxWidthClass="max-w-[520px]"
        footer={
          selfTestResult ? (
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  haptics.tap();
                  setSelfTestCopied(false);
                  setSelfTestResult(runCalcSelfTestSuite());
                }}
                className="min-h-[44px] rounded-2xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] text-[var(--ink)] text-xs font-bold inline-flex items-center justify-center gap-1.5 active:scale-95 transition"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>{isHi ? 'फिर जांचें' : 'Re-run'}</span>
              </button>
              <button
                type="button"
                onClick={async () => {
                  haptics.tap();
                  const ok = await copyTextNatively(selfTestResult.textReport);
                  if (ok) {
                    setSelfTestCopied(true);
                    setTimeout(() => setSelfTestCopied(false), 2500);
                  } else {
                    dispatchIslandToast({
                      kind: 'error',
                      title: isHi ? 'क्लिपबोर्ड कॉपी उपलब्ध नहीं है' : 'Clipboard copy blocked in preview',
                    });
                  }
                }}
                className="min-h-[44px] rounded-2xl bg-[var(--brand)] text-[var(--brand-fg)] text-xs font-bold inline-flex items-center justify-center gap-1.5 active:scale-95 transition"
              >
                {selfTestCopied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>
                  {selfTestCopied
                    ? isHi
                      ? 'रिपोर्ट कॉपी हुई'
                      : 'Copied Report'
                    : isHi
                      ? 'रिपोर्ट कॉपी करें'
                      : 'Copy report'}
                </span>
              </button>
            </div>
          ) : undefined
        }
      >
        {selfTestResult && (
          <div className="space-y-3 pb-2 font-tabular text-xs">
            <div
              className={`rounded-2xl border p-3.5 flex items-center justify-between gap-2 ${
                selfTestResult.failedCount === 0
                  ? 'bg-[var(--debit-tint)] border-[var(--debit-green)]/30 text-[var(--debit-green)]'
                  : 'bg-[var(--credit-tint)] border-[var(--credit-red)] text-[var(--credit-red)]'
              }`}
            >
              <div>
                <p className="font-extrabold text-sm">
                  {selfTestResult.failedCount === 0
                    ? isHi
                      ? `${selfTestResult.passedCount}/${selfTestResult.totalTests} जांच पास`
                      : `${selfTestResult.passedCount}/${selfTestResult.totalTests} Checks PASSED`
                    : isHi
                      ? `${selfTestResult.failedCount} जांच असफल`
                      : `${selfTestResult.failedCount} Checks FAILED`}
                </p>
                <p className="text-[11px] opacity-90">
                  {isHi
                    ? `रैंडम केस: ${selfTestResult.randomPassedCount}/${selfTestResult.randomScenarioCount} पास · समय: ${selfTestResult.durationMs}ms`
                    : `Random Shadow Checks: ${selfTestResult.randomPassedCount}/${selfTestResult.randomScenarioCount} PASS · ${selfTestResult.durationMs}ms`}
                </p>
              </div>
              <span className="px-2.5 py-1 rounded-full text-[11px] font-extrabold bg-[var(--surface)] border border-current/20">
                {selfTestResult.failedCount === 0 ? 'PASS' : 'FAIL'}
              </span>
            </div>

            <div className="space-y-2">
              {selfTestResult.items.map((item) => (
                <div
                  key={item.id}
                  className={`rounded-2xl border p-3 space-y-1 ${
                    item.passed
                      ? 'bg-[var(--surface-subtle)] border-[var(--glass-border)]'
                      : 'bg-[var(--credit-tint)] border-[var(--credit-red)]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--ink-muted)] mr-1.5">
                        {item.id}
                      </span>
                      <span className="font-bold text-[var(--ink)]">{item.name}</span>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold shrink-0 ${
                        item.passed
                          ? 'bg-[var(--debit-tint)] text-[var(--debit-green)]'
                          : 'bg-[var(--credit-tint)] text-[var(--credit-red)]'
                      }`}
                    >
                      {item.passed ? 'PASS' : 'FAIL'}
                    </span>
                  </div>
                  <div className="grid grid-cols-1 gap-0.5 text-[11px] text-[var(--ink-muted)]">
                    <p className="break-words [overflow-wrap:anywhere]">
                      <span className="font-semibold text-[var(--ink)]">Expected:</span> {item.expected}
                    </p>
                    <p className="break-words [overflow-wrap:anywhere]">
                      <span className="font-semibold text-[var(--ink)]">Actual:</span> {item.actual}
                    </p>
                    {item.details && (
                      <p className="text-[10px] text-[var(--credit-red)] font-semibold break-words [overflow-wrap:anywhere]">
                        {item.details}
                      </p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </DetentSheetOverlay>

      {/* Sheet 6: Confirm Reset Workspace Data */}
      <DetentSheetOverlay
        open={activeSheet === 'clear-data'}
        onClose={() => {
          if (busyAction === 'clear') return;
          setDangerConfirmInput('');
          setActiveSheet(null);
        }}
        title={
          isHi
            ? isPersonal
              ? 'पर्सनल डेटा साफ करें'
              : isAgriculture
                ? 'खेत डेटा साफ करें'
                : 'खाता डेटा साफ करें'
            : isPersonal
              ? 'Reset Personal Data'
              : isAgriculture
                ? 'Reset Farm Data'
                : 'Reset Account Data'
        }
        subtitle={displayShopName}
        initialDetent="peek"
        allowDetentToggle={false}
      >
        <div className="space-y-4">
          <div className="rounded-2xl bg-[var(--credit-tint)] p-4 text-xs font-bold text-[var(--credit-red)] leading-relaxed">
            {isHi
              ? `${displayShopName} के सभी रिकॉर्ड और एंट्री हमेशा के लिए साफ हो जाएंगे।`
              : isAgriculture
                ? `This will permanently erase all crops, labour, dealers, buyers, and entries for ${displayShopName}. Export a backup first.`
                : isPersonal
                  ? `This will permanently erase all contacts, entries, and interest records for ${displayShopName}. Export a backup first.`
                  : `This will permanently erase all parties, entries, bills, cashbook, staff logs, and stock items for ${displayShopName}. Export a backup first.`}
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-bold text-[var(--ink-muted)]">
              {isHi ? (
                <>
                  पुष्टि के लिए <span className="text-[var(--ink)]">&quot;DELETE&quot;</span> लिखें
                </>
              ) : (
                <>
                  Type <span className="text-[var(--ink)]">&quot;DELETE&quot;</span> to confirm
                </>
              )}
            </label>
            <input
              type="text"
              value={dangerConfirmInput}
              onChange={(e) => setDangerConfirmInput(e.target.value)}
              placeholder="DELETE"
              autoComplete="off"
              autoCapitalize="characters"
              className="w-full min-h-[46px] rounded-xl bg-[var(--surface-subtle)] px-3.5 text-sm font-bold text-[var(--ink)] outline-none focus:ring-2 focus:ring-[var(--credit-red)]"
            />
          </div>

          {sheetError && <p className="text-xs font-bold text-[var(--credit-red)]">{sheetError}</p>}

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              disabled={busyAction === 'clear' || dangerConfirmInput.trim().toUpperCase() !== 'DELETE'}
              onClick={() =>
                void runSafely(
                  'clear',
                  async () => {
                    await onClearAll();
                    setDangerConfirmInput('');
                  },
                  isHi
                    ? 'डेटा साफ हो गया'
                    : isAgriculture
                      ? 'Farm data cleared'
                      : isPersonal
                        ? 'Personal data cleared'
                        : 'Account data cleared',
                  true
                )
              }
              className="min-h-[48px] rounded-2xl bg-[var(--credit-red)] text-white text-xs font-extrabold disabled:opacity-40 transition"
            >
              {busyAction === 'clear'
                ? isHi
                  ? 'साफ हो रहा...'
                  : 'Resetting...'
                : isHi
                  ? 'डेटा साफ करें'
                  : isAgriculture
                    ? 'Reset Farm Data'
                    : isPersonal
                      ? 'Reset Personal Data'
                      : 'Reset Account Data'}
            </button>
            <button
              type="button"
              disabled={busyAction === 'clear'}
              onClick={() => {
                setDangerConfirmInput('');
                setActiveSheet(null);
              }}
              className="min-h-[48px] rounded-2xl bg-[var(--surface-subtle)] text-xs font-bold text-[var(--ink)] disabled:opacity-40"
            >
              {copy.cancel}
            </button>
          </div>
        </div>
      </DetentSheetOverlay>

      {/* Sheet 7: Confirm Delete All Data */}
      <DetentSheetOverlay
        open={activeSheet === 'delete-account'}
        onClose={() => {
          if (busyAction === 'delete-account') return;
          setDangerConfirmInput('');
          setActiveSheet(null);
        }}
        title={isHi ? 'पूरा डेटा हटाएं' : 'Delete All Data'}
        subtitle={isHi ? 'स्थायी कार्रवाई' : 'Permanent Action'}
        initialDetent="peek"
        allowDetentToggle={false}
      >
        <div className="space-y-4">
          <div className="rounded-2xl bg-[var(--credit-tint)] p-4 text-xs font-bold text-[var(--credit-red)] leading-relaxed">
            {isHi
              ? 'इस फोन और जुड़े हुए Gmail बैकअप से आपका सारा हिसाब हमेशा के लिए हट जाएगा।'
              : 'Permanently removes your data from this phone and any linked Gmail backup.'}
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-bold text-[var(--ink-muted)]">
              {isHi ? (
                <>
                  पुष्टि के लिए <span className="text-[var(--ink)]">&quot;DELETE&quot;</span> लिखें
                </>
              ) : (
                <>
                  Type <span className="text-[var(--ink)]">&quot;DELETE&quot;</span> to confirm
                </>
              )}
            </label>
            <input
              type="text"
              value={dangerConfirmInput}
              onChange={(e) => setDangerConfirmInput(e.target.value)}
              placeholder="DELETE"
              autoComplete="off"
              autoCapitalize="characters"
              className="w-full min-h-[46px] rounded-xl bg-[var(--surface-subtle)] px-3.5 text-sm font-bold text-[var(--ink)] outline-none focus:ring-2 focus:ring-[var(--credit-red)]"
            />
          </div>

          {sheetError && <p className="text-xs font-bold text-[var(--credit-red)]">{sheetError}</p>}

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              disabled={
                busyAction === 'delete-account' ||
                dangerConfirmInput.trim().toUpperCase() !== 'DELETE'
              }
              onClick={() =>
                void runSafely(
                  'delete-account',
                  async () => {
                    await onDeleteAccount();
                    setDangerConfirmInput('');
                  },
                  isHi ? 'डेटा हटा दिया गया' : 'All data deleted',
                  true
                )
              }
              className="min-h-[48px] rounded-2xl bg-[var(--credit-red)] text-white text-xs font-extrabold disabled:opacity-40 transition"
            >
              {busyAction === 'delete-account'
                ? isHi
                  ? 'हटाया जा रहा...'
                  : 'Deleting...'
                : isHi
                  ? 'हमेशा के लिए हटाएं'
                  : 'Delete Forever'}
            </button>
            <button
              type="button"
              disabled={busyAction === 'delete-account'}
              onClick={() => {
                setDangerConfirmInput('');
                setActiveSheet(null);
              }}
              className="min-h-[48px] rounded-2xl bg-[var(--surface-subtle)] text-xs font-bold text-[var(--ink)] disabled:opacity-40"
            >
              {copy.cancel}
            </button>
          </div>
        </div>
      </DetentSheetOverlay>

      {onSaveProfilePhoto && (
        <PhotoPickerSheet
          open={activeSheet === 'photo'}
          onClose={() => setActiveSheet(null)}
          title={isHi ? 'प्रोफ़ाइल फोटो' : 'Profile Picture'}
          subtitle={displayShopName}
          displayName={displayShopName}
          currentPhoto={profilePhoto}
          monochromeFallback
          isHindi={isHi}
          onSavePhoto={async (dataUrl) => {
            await onSaveProfilePhoto(dataUrl);
            flash(isHi ? 'प्रोफ़ाइल फोटो अपडेट हो गई' : 'Profile picture updated');
          }}
          onRemovePhoto={async () => {
            await onSaveProfilePhoto('');
            flash(isHi ? 'प्रोफ़ाइल फोटो हटाई गई' : 'Profile picture removed');
          }}
        />
      )}
    </div>
  );
};

interface BusinessProfileViewProps {
  business: Business;
  language?: LanguageCode;
  isPersonal?: boolean;
  isAgriculture?: boolean;
  canDeleteBusiness?: boolean;
  onBack: () => void;
  onSave: (patch: Partial<Business>) => Promise<void>;
  onDeleteBusiness?: () => Promise<void>;
}

function parseFarmAreaFromCategory(rawCat: string): { area: string; unit: 'Bigha' | 'Acre' } {
  const match = String(rawCat || '').match(/^(\d+(?:\.\d+)?)\s*(Bigha|Acre)$/i);
  if (match) {
    return {
      area: match[1],
      unit: match[2].toLowerCase() === 'acre' ? 'Acre' : 'Bigha',
    };
  }
  return { area: '', unit: 'Bigha' };
}

export const BusinessProfileView: React.FC<BusinessProfileViewProps> = ({
  business,
  language = 'en',
  isPersonal = false,
  isAgriculture = false,
  canDeleteBusiness = false,
  onBack,
  onSave,
  onDeleteBusiness,
}) => {
  const isHi = language === 'hi';
  const isDefaultStore = isGenericProfileName(business.name);
  const parsedFarmArea = parseFarmAreaFromCategory(business.category);
  const [name, setName] = useState(
    (isPersonal || isAgriculture) && isDefaultStore ? '' : business.name
  );
  const [phone, setPhone] = useState(business.phone);
  const [gstNumber, setGstNumber] = useState(business.gstNumber);
  const [businessType, setBusinessType] = useState(business.businessType);
  const [category, setCategory] = useState(business.category);
  const [farmLandArea, setFarmLandArea] = useState(parsedFarmArea.area);
  const [farmLandUnit, setFarmLandUnit] = useState<'Bigha' | 'Acre'>(parsedFarmArea.unit);
  const [address, setAddress] = useState(business.address);
  const [email, setEmail] = useState(business.email);
  const [about, setAbout] = useState(business.about);
  const [upiId, setUpiId] = useState(business.upiId);
  const [logoImage, setLogoImage] = useState(business.logoImage || '');
  const [photoSheetOpen, setPhotoSheetOpen] = useState(false);
  const [upiCopied, setUpiCopied] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savedToast, setSavedToast] = useState(false);
  const [formError, setFormError] = useState('');
  const [confirmDeleteBiz, setConfirmDeleteBiz] = useState(false);
  const [deletingBiz, setDeletingBiz] = useState(false);
  const [showCardModal, setShowCardModal] = useState(false);

  useBackStack(showCardModal || photoSheetOpen, () => {
    setPhotoSheetOpen(false);
    setShowCardModal(false);
  });
  const gstCheck = verifyGstinChecksum(gstNumber);

  const isNonRetail = isPersonal || isAgriculture;
  const cardDisplayName = isPersonal
    ? name.trim() || (isHi ? 'निजी प्रोफ़ाइल' : 'Personal Profile')
    : isAgriculture
      ? name.trim() || (isHi ? 'खेत प्रोफ़ाइल' : 'Farm Profile')
      : name.trim() || (isHi ? 'मेरी दुकान' : 'My Shop');

  const farmAreaDisplay = farmLandArea.trim()
    ? `${farmLandArea.trim()} ${farmLandUnit === 'Acre' ? (isHi ? 'एकड़' : 'Acre') : (isHi ? 'बीघा' : 'Bigha')}`
    : '';

  const handleSave = async () => {
    setFormError('');
    if (phone && !isValidIndianMobile(phone)) {
      setFormError(
        isHi ? 'सही 10 अंकों का मोबाइल नंबर डालें।' : 'Enter a valid 10-digit Indian mobile number.'
      );
      return;
    }
    if (!isNonRetail && gstNumber && !isValidGstNumber(gstNumber)) {
      setFormError(
        isHi
          ? 'जीएसटी नंबर 15 सही अक्षरों का होना चाहिए।'
          : 'GSTIN must be 15 valid characters (e.g. 27AABCU9603R1ZM).'
      );
      return;
    }
    if (upiId && !isValidUpiId(upiId)) {
      setFormError(
        isHi
          ? 'सही यूपीआई आईडी डालें (जैसे name@okicici)।'
          : isNonRetail
            ? 'Enter a valid UPI ID (e.g. yourname@okicici).'
            : 'Enter a valid UPI ID (e.g. shopname@okicici).'
      );
      return;
    }
    setSaving(true);
    try {
      await onSave({
        name: isPersonal
          ? name.trim() || 'Personal Profile'
          : isAgriculture
            ? name.trim() || 'Farm Profile'
            : name.trim() || 'My Shop',
        phone: phone.trim(),
        ...(isPersonal
          ? {}
          : isAgriculture
            ? {
                businessType: 'Agriculture & Farming',
                category: farmLandArea.trim() ? `${farmLandArea.trim()} ${farmLandUnit}` : '',
              }
            : {
                gstNumber: gstNumber.trim().toUpperCase(),
                businessType: businessType.trim(),
                category: category.trim(),
              }),
        address: address.trim(),
        email: email.trim(),
        about: about.trim(),
        upiId: upiId.trim(),
        logoImage,
      });
      setSavedToast(true);
      setTimeout(() => setSavedToast(false), 2500);
    } catch (err) {
      setFormError(
        err instanceof Error
          ? err.message
          : isHi
            ? 'प्रोफ़ाइल सेव नहीं हो सकी।'
            : 'Failed to save profile.'
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto space-y-5 pb-32">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={onBack}
            aria-label={isHi ? 'सेटिंग में वापस' : 'Back to Settings'}
            className="w-11 h-11 rounded-full liquid-glass flex items-center justify-center text-[var(--ink)] active:scale-95 transition shrink-0"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <h1 className="font-display text-2xl font-extrabold tracking-tight text-[var(--ink)]">
              {isPersonal
                ? isHi
                  ? 'निजी प्रोफ़ाइल'
                  : 'Personal Profile'
                : isAgriculture
                  ? isHi
                    ? 'खेत प्रोफ़ाइल'
                    : 'Farm Profile'
                  : isHi
                    ? 'दुकान प्रोफ़ाइल'
                    : 'Shop Profile'}
            </h1>
            <p className="text-xs font-medium text-[var(--ink-muted)]">
              {isPersonal
                ? isHi
                  ? 'आपकी जानकारी और यूपीआई भुगतान कार्ड'
                  : 'Your personal details and UPI payment card'
                : isAgriculture
                  ? isHi
                    ? 'किसान का नाम, गांव, जमीन और यूपीआई विवरण'
                    : 'Farmer name, village, land area and UPI details'
                  : isHi
                    ? 'दुकान की जानकारी, जीएसटी और विज़िटिंग कार्ड'
                    : 'Store details, GSTIN, and visiting card'}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setShowCardModal(true)}
          className="min-h-[44px] px-4 rounded-full bg-[var(--surface-subtle)] border border-[var(--glass-border)] text-[var(--ink)] text-xs font-semibold inline-flex items-center gap-1.5 active:scale-95 transition shrink-0"
        >
          <CreditCard className="w-4 h-4" />
          <span>{isHi ? 'कार्ड शेयर करें' : 'Share Card'}</span>
        </button>
      </div>

      {/* Profile / Farm / Business Card Preview */}
      <div className="ios27-pass-indigo rounded-[22px] p-5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-3 min-w-0">
            <motion.button
              type="button"
              whileTap={{ scale: 0.94 }}
              transition={SNAPPY_SPRING}
              onClick={() => {
                haptics.tap();
                setPhotoSheetOpen(true);
              }}
              aria-label={
                isPersonal
                  ? isHi
                    ? 'प्रोफ़ाइल फोटो बदलें'
                    : 'Change profile photo'
                  : isHi
                    ? 'फोटो बदलें'
                    : 'Change store photo'
              }
              className="relative shrink-0 rounded-full focus:outline-none focus:ring-2 focus:ring-white/70 will-change-transform"
            >
              <ProfileAvatar
                src={logoImage}
                name={cardDisplayName}
                sizeClass="w-14 h-14 ring-2 ring-white/25"
                textClass="text-xl"
                pulseOnUpdate
              />
              <span
                aria-hidden="true"
                className="absolute -bottom-0.5 -right-0.5 w-6 h-6 rounded-full bg-white text-[#0A0A0A] flex items-center justify-center shadow"
              >
                <Camera className="w-3 h-3" strokeWidth={2.2} />
              </span>
            </motion.button>
            <div className="min-w-0">
              <h2 className="font-display text-xl font-extrabold truncate">{cardDisplayName}</h2>
              {(isPersonal ||
                isAgriculture ||
                Boolean(category.trim() || businessType.trim())) && (
                <p className="text-xs opacity-90 truncate">
                  {isPersonal
                    ? about.trim() || (isHi ? 'निजी' : 'Personal')
                    : isAgriculture
                      ? [farmAreaDisplay, address.trim()].filter(Boolean).join(' · ') ||
                        (isHi ? 'खेती' : 'Agriculture & Farming')
                      : [category.trim(), businessType.trim()].filter(Boolean).join(' · ')}
                </p>
              )}
              <button
                type="button"
                onClick={() => {
                  haptics.tap();
                  setPhotoSheetOpen(true);
                }}
                className="mt-1 text-[11px] font-bold underline underline-offset-2 opacity-90 hover:opacity-100"
              >
                {logoImage
                  ? isHi
                    ? 'फोटो बदलें'
                    : 'Change Photo'
                  : isHi
                    ? 'फोटो जोड़ें'
                    : 'Add Custom Photo'}
              </button>
            </div>
          </div>
          {isPersonal ? (
            <User className="w-6 h-6 opacity-80 shrink-0" />
          ) : isAgriculture ? (
            <Sprout className="w-6 h-6 opacity-80 shrink-0" />
          ) : (
            <Building2 className="w-6 h-6 opacity-80 shrink-0" />
          )}
        </div>
        <div className="text-xs space-y-1 opacity-95 pt-2">
          {phone && (
            <p className="font-tabular">
              {isHi ? 'मोबाइल:' : 'Mobile:'} +91 {phone}
            </p>
          )}
          {!isNonRetail && gstNumber && (
            <p className="font-tabular">
              {isHi ? 'जीएसटी:' : 'GSTIN:'} {gstNumber}
            </p>
          )}
          {upiId && (
            <p className="font-tabular">
              {isHi ? 'यूपीआई:' : 'UPI:'} {upiId}
            </p>
          )}
          {address && !isAgriculture && <p>{address}</p>}
          {isAgriculture && about && <p>{about}</p>}
        </div>
      </div>

      {/* Profile Form */}
      <div className="ios27-inset-group rounded-[22px] p-5 space-y-3.5">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div>
            <label className="block text-xs font-bold text-[var(--ink-muted)] mb-1">
              {isPersonal
                ? isHi
                  ? 'पूरा नाम'
                  : 'Full Name'
                : isAgriculture
                  ? isHi
                    ? 'किसान का नाम'
                    : 'Farmer Name'
                  : isHi
                    ? 'दुकान का नाम'
                    : 'Business / Shop Name'}
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={
                isPersonal
                  ? isHi
                    ? 'अपना पूरा नाम लिखें'
                    : 'Enter your full name'
                  : isAgriculture
                    ? isHi
                      ? 'किसान का नाम लिखें'
                      : 'Enter farmer name'
                    : isHi
                      ? 'दुकान का नाम लिखें'
                      : 'Enter shop name'
              }
              className="w-full min-h-[44px] rounded-2xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] px-3.5 text-sm font-bold text-[var(--ink)] outline-none focus:ring-2 focus:ring-[var(--brand)]"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-[var(--ink-muted)] mb-1">
              {isHi ? 'मोबाइल नंबर' : 'Mobile Number'}
            </label>
            <input
              type="tel"
              maxLength={14}
              value={phone}
              onChange={(e) => setPhone(normalizeIndianPhoneInput(e.target.value))}
              placeholder={isHi ? '10 अंकों का नंबर' : '10-digit mobile number'}
              className="w-full min-h-[44px] rounded-2xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] px-3.5 text-sm font-tabular font-bold text-[var(--ink)] outline-none focus:ring-2 focus:ring-[var(--brand)]"
            />
          </div>
          {!isNonRetail && (
            <div>
              <label className="block text-xs font-bold text-[var(--ink-muted)] mb-1">
                {isHi ? 'जीएसटी नंबर' : 'GST Number'}
              </label>
              <input
                type="text"
                value={gstNumber}
                onChange={(e) => setGstNumber(e.target.value.toUpperCase())}
                placeholder="22AAAAA0000A1Z5"
                className="w-full min-h-[44px] rounded-2xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] px-3.5 text-sm font-tabular uppercase text-[var(--ink)] outline-none focus:ring-2 focus:ring-[var(--brand)]"
              />
              {gstNumber.trim() !== '' && gstCheck.message && (
                <p
                  className={`mt-1 text-[11px] font-semibold ${
                    gstCheck.validChecksum
                      ? 'text-[var(--debit-green)]'
                      : gstCheck.validFormat && gstCheck.validState
                        ? 'text-[var(--alert-amber)]'
                        : 'text-[var(--credit-red)]'
                  }`}
                >
                  {gstCheck.message}
                </p>
              )}
            </div>
          )}

          {isAgriculture && (
            <div>
              <label className="block text-xs font-bold text-[var(--ink-muted)] mb-1">
                {isHi ? 'कुल जमीन' : 'Total Land Area'}
              </label>
              <div className="flex gap-2 min-w-0">
                <input
                  type="number"
                  min="0"
                  step="0.5"
                  value={farmLandArea}
                  onChange={(e) => setFarmLandArea(e.target.value)}
                  placeholder={isHi ? 'जैसे 12' : 'e.g. 12'}
                  className="flex-1 min-w-0 min-h-[44px] rounded-2xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] px-3.5 text-sm font-tabular font-bold text-[var(--ink)] outline-none focus:ring-2 focus:ring-[var(--brand)]"
                />
                <div className="grid grid-cols-2 rounded-2xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] p-1 shrink-0">
                  {(['Bigha', 'Acre'] as const).map((unit) => (
                    <button
                      key={unit}
                      type="button"
                      onClick={() => {
                        haptics.tap();
                        setFarmLandUnit(unit);
                      }}
                      className={`min-h-[36px] px-3 rounded-xl text-xs font-bold transition ${
                        farmLandUnit === unit
                          ? 'bg-[var(--brand)] text-[var(--brand-fg)]'
                          : 'text-[var(--ink-muted)]'
                      }`}
                    >
                      {unit === 'Acre' ? (isHi ? 'एकड़' : 'Acre') : (isHi ? 'बीघा' : 'Bigha')}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-bold text-[var(--ink-muted)] mb-1">
              {isHi ? 'यूपीआई आईडी' : 'UPI ID'} {isNonRetail ? (isHi ? '(क्यूआर के लिए)' : '(for payment QR)') : ''}
            </label>
            <input
              type="text"
              value={upiId}
              onChange={(e) => setUpiId(e.target.value)}
              placeholder={isNonRetail ? 'yourname@okicici' : 'shopname@okicici'}
              className="w-full min-h-[44px] rounded-2xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] px-3.5 text-sm font-bold text-[var(--ink)] outline-none focus:ring-2 focus:ring-[var(--brand)]"
            />
          </div>
          {!isNonRetail && (
            <>
              <div>
                <label className="block text-xs font-bold text-[var(--ink-muted)] mb-1">
                  {isHi ? 'व्यापार का प्रकार' : 'Business Type'}
                </label>
                <input
                  type="text"
                  value={businessType}
                  onChange={(e) => setBusinessType(e.target.value)}
                  placeholder={isHi ? 'खुदरा / थोक' : 'Retailer / Wholesaler'}
                  className="w-full min-h-[44px] rounded-2xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] px-3.5 text-sm text-[var(--ink)] outline-none focus:ring-2 focus:ring-[var(--brand)]"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[var(--ink-muted)] mb-1">
                  {isHi ? 'श्रेणी' : 'Category'}
                </label>
                <input
                  type="text"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  placeholder={isHi ? 'किराना / मेडिकल / हार्डवेयर' : 'Grocery / Medical / Hardware'}
                  className="w-full min-h-[44px] rounded-2xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] px-3.5 text-sm text-[var(--ink)] outline-none focus:ring-2 focus:ring-[var(--brand)]"
                />
              </div>
            </>
          )}
        </div>

        <div>
          <label className="block text-xs font-bold text-[var(--ink-muted)] mb-1">
            {isPersonal
              ? isHi
                ? 'पता / शहर (वैकल्पिक)'
                : 'Address / City (Optional)'
              : isAgriculture
                ? isHi
                  ? 'गांव / शहर'
                  : 'Village / City'
                : isHi
                  ? 'दुकान का पता'
                  : 'Shop Address'}
          </label>
          <input
            type="text"
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            placeholder={
              isPersonal
                ? isHi
                  ? 'शहर या मोहल्ला'
                  : 'City or home area'
                : isAgriculture
                  ? isHi
                    ? 'गांव, तहसील या शहर'
                    : 'Village, Tehsil or City'
                  : isHi
                    ? 'मुख्य बाजार रोड'
                    : 'Main Market Road'
            }
            className="w-full min-h-[44px] rounded-2xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] px-3.5 text-sm text-[var(--ink)] outline-none focus:ring-2 focus:ring-[var(--brand)]"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          {!isNonRetail && (
            <div>
              <label className="block text-xs font-bold text-[var(--ink-muted)] mb-1">
                {isHi ? 'ईमेल' : 'Email'}
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full min-h-[44px] rounded-2xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] px-3.5 text-sm text-[var(--ink)] outline-none focus:ring-2 focus:ring-[var(--brand)]"
              />
            </div>
          )}
          <div className={isNonRetail ? 'sm:col-span-2' : ''}>
            <label className="block text-xs font-bold text-[var(--ink-muted)] mb-1">
              {isPersonal
                ? isHi
                  ? 'परिचय / नोट (वैकल्पिक)'
                  : 'About / Note (Optional)'
                : isAgriculture
                  ? isHi
                    ? 'खेत के बारे में (वैकल्पिक)'
                    : 'About Farm (Optional)'
                  : isHi
                    ? 'दुकान के बारे में'
                    : 'About Shop'}
            </label>
            <input
              type="text"
              value={about}
              onChange={(e) => setAbout(e.target.value)}
              placeholder={
                isPersonal
                  ? isHi
                    ? 'संक्षिप्त नोट या भुगतान विवरण'
                    : 'Short bio or payment note'
                  : isAgriculture
                    ? isHi
                      ? 'मुख्य फसलें या खेत का नोट'
                      : 'Main crops or farm note'
                    : isHi
                      ? 'किराना और रोज़मर्रा का सामान'
                      : 'Fresh groceries & daily essentials'
              }
              className="w-full min-h-[44px] rounded-2xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] px-3.5 text-sm text-[var(--ink)] outline-none focus:ring-2 focus:ring-[var(--brand)]"
            />
          </div>
        </div>

        {formError && <p className="text-xs font-bold text-[var(--credit-red)]">{formError}</p>}

        <button
          type="button"
          disabled={saving}
          onClick={handleSave}
          className="w-full min-h-[48px] rounded-full bg-[var(--brand)] hover:bg-[var(--brand-hover)] text-[var(--brand-fg)] font-semibold text-sm tactile-key-primary disabled:opacity-60 active:scale-95 transition"
        >
          {saving
            ? isHi
              ? 'सेव हो रहा है...'
              : 'Saving Profile...'
            : savedToast
              ? isHi
                ? 'सेव हो गया ✓'
                : 'Saved ✓'
              : isPersonal
                ? isHi
                  ? 'प्रोफ़ाइल सेव करें'
                  : 'Save Profile'
                : isAgriculture
                  ? isHi
                    ? 'खेत प्रोफ़ाइल सेव करें'
                    : 'Save Farm Profile'
                  : isHi
                    ? 'दुकान प्रोफ़ाइल सेव करें'
                    : 'Save Shop Profile'}
        </button>

        {canDeleteBusiness && onDeleteBusiness && (
          <div className="pt-2">
            {!confirmDeleteBiz ? (
              <button
                type="button"
                onClick={() => setConfirmDeleteBiz(true)}
                className="w-full min-h-[44px] rounded-xl bg-[var(--credit-tint)] text-xs font-bold text-[var(--credit-red)] active:scale-95 transition"
              >
                {isHi
                  ? `खाता हटाएं (${cardDisplayName})`
                  : isNonRetail
                    ? `Delete Workspace (${cardDisplayName})`
                    : `Delete This Business (${business.name})`}
              </button>
            ) : (
              <div className="rounded-2xl bg-[var(--credit-tint)] p-3.5 space-y-2.5">
                <p className="text-xs font-bold text-[var(--credit-red)] text-center">
                  {isHi
                    ? `${cardDisplayName} और इसकी सभी एंट्री हटाएं?`
                    : isNonRetail
                      ? `Delete ${cardDisplayName} and all its entries?`
                      : `Delete ${business.name} and all its customers, bills & stock?`}
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={deletingBiz}
                    onClick={async () => {
                      setDeletingBiz(true);
                      try {
                        await onDeleteBusiness();
                      } catch (err) {
                        setFormError(
                          err instanceof Error
                            ? err.message
                            : isHi
                              ? 'खाता हटाया नहीं जा सका।'
                              : 'Could not delete workspace.'
                        );
                        setDeletingBiz(false);
                      }
                    }}
                    className="min-h-[44px] rounded-xl bg-[var(--credit-red)] text-white text-xs font-bold shadow-sm"
                  >
                    {deletingBiz
                      ? isHi
                        ? 'हटाया जा रहा...'
                        : 'Deleting...'
                      : isHi
                        ? 'हाँ, हटाएं'
                        : 'Yes, Delete'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteBiz(false)}
                    className="min-h-[44px] rounded-xl bg-[var(--surface)] text-xs font-bold text-[var(--ink)]"
                  >
                    {isHi ? 'रद्द करें' : 'Cancel'}
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      <DetentSheetOverlay
        open={showCardModal}
        onClose={() => setShowCardModal(false)}
        title={
          isPersonal
            ? isHi
              ? 'निजी भुगतान कार्ड'
              : 'Personal Payment Card'
            : isAgriculture
              ? isHi
                ? 'किसान संपर्क व यूपीआई कार्ड'
                : 'Farmer Contact & UPI Card'
              : isHi
                ? 'डिजिटल विज़िटिंग कार्ड'
                : 'Digital Visiting Card'
        }
        subtitle={cardDisplayName}
        initialDetent="peek"
      >
        <div className="space-y-4 text-center">
          <div className="ios27-pass-indigo rounded-[24px] p-5 space-y-2 text-left">
            <div className="flex items-center gap-3">
              <ProfileAvatar
                src={logoImage}
                name={cardDisplayName}
                sizeClass="w-12 h-12 ring-2 ring-white/25"
                textClass="text-lg"
              />
              <div className="min-w-0">
                <p className="font-display text-xl font-extrabold truncate">{cardDisplayName}</p>
                {(isPersonal || isAgriculture || Boolean(about.trim() || category.trim())) && (
                  <p className="text-xs opacity-90 truncate">
                    {isPersonal
                      ? about.trim() || (isHi ? 'निजी' : 'Personal')
                      : isAgriculture
                        ? [farmAreaDisplay, about.trim()].filter(Boolean).join(' · ') ||
                          (isHi ? 'खेती' : 'Agriculture & Farming')
                        : about.trim() || category.trim()}
                  </p>
                )}
              </div>
            </div>
            {phone && (
              <p className="text-xs font-tabular">
                {isHi ? 'मोबाइल:' : 'Mobile:'} +91 {phone}
              </p>
            )}
            {address && <p className="text-xs">{address}</p>}
          </div>
          {upiId && (
            <div className="space-y-2">
              <div className="mx-auto w-fit p-3.5 bg-white rounded-2xl shadow-md">
                <QRCodeSVG value={buildUpiUri(upiId, cardDisplayName)} size={140} />
              </div>
              <button
                type="button"
                onClick={async () => {
                  haptics.tap();
                  const ok = await copyTextNatively(upiId);
                  if (ok) {
                    setUpiCopied(true);
                    setTimeout(() => setUpiCopied(false), 2000);
                  } else {
                    dispatchIslandToast({
                      kind: 'error',
                      title: isHi ? 'यूपीआई कॉपी नहीं हो सका' : 'Clipboard copy blocked',
                    });
                  }
                }}
                className="mx-auto min-h-[40px] px-3.5 rounded-full bg-[var(--surface-subtle)] border border-[var(--glass-border)] text-xs font-bold text-[var(--ink)] inline-flex items-center gap-1.5 active:scale-95 transition"
              >
                {upiCopied ? <Check className="w-3.5 h-3.5 text-[var(--debit-green)]" /> : <Copy className="w-3.5 h-3.5" />}
                <span className="font-tabular">{upiCopied ? (isHi ? 'यूपीआई कॉपी हुआ' : 'UPI Copied') : upiId}</span>
              </button>
            </div>
          )}
          <button
            type="button"
            onClick={() => {
              haptics.tap();
              void openExternalNativeUrl(
                `https://wa.me/?text=${encodeURIComponent(
                  isPersonal || isAgriculture
                    ? `${cardDisplayName}${farmAreaDisplay ? ` (${farmAreaDisplay})` : ''}${
                        phone ? ` · ${isHi ? 'मोबाइल' : 'Mobile'} +91 ${phone}` : ''
                      }${address ? ` · ${address}` : ''}${upiId ? ` · UPI: ${upiId}` : ''}`
                    : `${cardDisplayName}${phone ? ` · +91 ${phone}` : ''}${
                        address ? ` · ${address}` : ''
                      }${upiId ? ` · UPI: ${upiId}` : ''}`
                )}`
              );
            }}
            className="w-full min-h-[48px] rounded-2xl bg-[var(--brand)] hover:bg-[var(--brand-hover)] active:scale-95 text-[var(--brand-fg)] font-bold flex items-center justify-center gap-2 tactile-key-primary transition"
          >
            <Share2 className="w-4 h-4" />
            <span>{isHi ? 'व्हाट्सऐप पर भेजें' : 'Share on WhatsApp'}</span>
          </button>
        </div>
      </DetentSheetOverlay>

      <PhotoPickerSheet
        open={photoSheetOpen}
        onClose={() => setPhotoSheetOpen(false)}
        title={
          isPersonal
            ? isHi
              ? 'प्रोफ़ाइल फोटो'
              : 'Profile Picture'
            : isAgriculture
              ? isHi
                ? 'खेत की फोटो'
                : 'Farm Picture'
              : isHi
                ? 'दुकान की फोटो'
                : 'Store Picture'
        }
        subtitle={cardDisplayName}
        displayName={cardDisplayName}
        currentPhoto={logoImage}
        isHindi={isHi}
        onSavePhoto={async (dataUrl) => {
          setLogoImage(dataUrl);
          await onSave({ logoImage: dataUrl });
        }}
        onRemovePhoto={async () => {
          setLogoImage('');
          await onSave({ logoImage: '' });
        }}
      />
    </div>
  );
};

interface AccountSummaryViewProps {
  accounts: LedgerAccount[];
  transactions: LedgerTransaction[];
  language?: LanguageCode;
  showBackButton?: boolean;
  isPersonal?: boolean;
  isAgriculture?: boolean;
  fyLabel?: string;
  onBack: () => void;
  onExportJson: () => Promise<void> | void;
  onExportCsv: () => Promise<void> | void;
  onExportCompletePdf?: () => Promise<void> | void;
}

export const AccountSummaryView: React.FC<AccountSummaryViewProps> = ({
  accounts,
  transactions,
  language = 'en',
  showBackButton = true,
  isPersonal = false,
  isAgriculture = false,
  fyLabel,
  onBack,
  onExportJson,
  onExportCsv,
  onExportCompletePdf,
}) => {
  const isHi = language === 'hi';
  const [exportBusy, setExportBusy] = useState<'json' | 'csv' | 'pdf' | null>(null);
  const [exportFeedback, setExportFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(
    null
  );

  const runSummaryExport = async (kind: 'json' | 'csv' | 'pdf') => {
    haptics.tap();
    setExportBusy(kind);
    setExportFeedback(null);
    try {
      if (kind === 'json') await onExportJson();
      else if (kind === 'pdf' && onExportCompletePdf) await onExportCompletePdf();
      else await onExportCsv();
      setExportFeedback({
        kind: 'ok',
        text:
          kind === 'json'
            ? isHi
              ? 'बैकअप फाइल सेव हो गई'
              : 'Backup file saved'
            : kind === 'pdf'
              ? isHi
                ? 'स्टैंडर्ड PDF डाउनलोड हो गई'
                : 'Standard A4 PDF downloaded'
              : isHi
                ? 'CSV सेव हो गई'
                : 'CSV exported',
      });
    } catch (err) {
      setExportFeedback({
        kind: 'err',
        text: err instanceof Error ? err.message : isHi ? 'एक्सपोर्ट नहीं हो सका' : 'Export failed.',
      });
    } finally {
      setExportBusy(null);
    }
  };
  const isPersonalMode =
    isPersonal || (!isAgriculture && accounts.every((a) => !a.kind || a.kind === 'customer'));
  const customers = accounts.filter((a) => a.kind === 'customer');
  const suppliers = accounts.filter((a) => a.kind === 'supplier');
  const custDue = customers.filter((a) => a.balance > 0).reduce((s, a) => s + a.balance, 0);
  const custAdv = customers
    .filter((a) => a.balance < 0)
    .reduce((s, a) => s + Math.abs(a.balance), 0);
  const suppDue = suppliers.reduce((s, a) => s + Math.abs(a.balance), 0);

  return (
    <div className="space-y-4 pb-36">
      <div className="flex items-center justify-between gap-2.5 flex-wrap">
        <div className="flex items-center gap-2.5 min-w-0">
          {showBackButton && (
            <button
              type="button"
              onClick={onBack}
              aria-label={isHi ? 'वापस' : 'Back to Ledger'}
              className="w-11 h-11 rounded-full liquid-glass flex items-center justify-center text-[var(--ink)] active:scale-95 transition shrink-0"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
          )}
          <div className="min-w-0">
            <h1 className="font-display text-2xl font-extrabold tracking-tight text-[var(--ink)] truncate">
              {isHi ? 'कुल हिसाब' : 'Account Summary'}
            </h1>
            <p className="text-xs font-medium text-[var(--ink-muted)] truncate">
              {isHi ? 'लेन-देन और रिपोर्ट' : 'Receivables, payables, and instant PDF/backup export'}
            </p>
          </div>
        </div>
        {fyLabel && (
          <span className="px-2.5 py-1 rounded-full ios-glass-regular text-[11px] font-bold text-[var(--ink)] shrink-0">
            {fyLabel}
          </span>
        )}
      </div>

      <div className="ios27-inset-group rounded-[22px] p-5 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-base font-extrabold text-[var(--ink)]">
            {isHi
              ? isAgriculture
                ? 'खरीदार'
                : 'पार्टियां (लेने हैं)'
              : isPersonalMode
                ? 'People (Receivable)'
                : isAgriculture
                  ? 'Crop Buyers (Receivable)'
                  : 'Customer Accounts'}
          </h2>
          <span className="text-xs font-semibold text-[var(--ink-muted)] font-tabular">
            {customers.length} {isHi ? 'नाम' : isPersonalMode ? 'people' : isAgriculture ? 'buyers' : 'customers'}
          </span>
        </div>
        <div className="grid grid-cols-2 gap-3 font-tabular">
          <div className="min-w-0 rounded-2xl ios-liquid-glass-tinted-jama p-4">
            <p className="text-xs font-bold text-[var(--debit-green)] truncate">
              {isHi ? 'लेने हैं' : isPersonalMode || isAgriculture ? 'You Will Get' : 'Receivable'}
            </p>
            <p className="text-base sm:text-xl font-extrabold text-[var(--debit-green)] mt-0.5 truncate whitespace-nowrap">
              {formatExactINR(custDue)}
            </p>
          </div>
          <div className="min-w-0 rounded-2xl ios-liquid-glass-regular p-4">
            <p className="text-xs font-bold text-[var(--ink-muted)] truncate">
              {isHi ? 'जमा / एडवांस' : isPersonalMode || isAgriculture ? 'Advance Paid' : 'Advance'}
            </p>
            <p className="text-base sm:text-xl font-extrabold text-[var(--ink)] mt-0.5 truncate whitespace-nowrap">
              {formatExactINR(custAdv)}
            </p>
          </div>
        </div>
      </div>

      <div className="ios27-inset-group rounded-[22px] p-5 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-base font-extrabold text-[var(--ink)]">
            {isHi
              ? isAgriculture
                ? 'डीलर (देने हैं)'
                : 'देने हैं'
              : isPersonalMode
                ? 'People (Payable)'
                : isAgriculture
                  ? 'Dealers & Suppliers (Payable)'
                  : 'Supplier Accounts'}
          </h2>
          <span className="text-xs font-semibold text-[var(--ink-muted)] font-tabular">
            {suppliers.length} {isHi ? 'नाम' : isPersonalMode ? 'people' : isAgriculture ? 'dealers' : 'suppliers'}
          </span>
        </div>
        <p className="text-base sm:text-2xl font-extrabold font-tabular text-[var(--credit-red)] truncate whitespace-nowrap">
          {formatExactINR(suppDue)}
        </p>
        <p className="text-xs text-[var(--ink-muted)] font-tabular">
          {isHi ? `कुल एंट्री: ${transactions.length}` : `Total recorded entries: ${transactions.length}`}
        </p>
      </div>

      {exportFeedback && (
        <p
          role={exportFeedback.kind === 'err' ? 'alert' : 'status'}
          className={`rounded-2xl px-4 py-2.5 text-xs font-bold text-center ${
            exportFeedback.kind === 'err'
              ? 'ios-liquid-glass-tinted-udhar text-[var(--credit-red)]'
              : 'ios-liquid-glass-tinted-jama text-[var(--debit-green)]'
          }`}
        >
          {exportFeedback.text}
        </p>
      )}

      <div className={`grid grid-cols-1 ${onExportCompletePdf ? 'sm:grid-cols-3' : 'sm:grid-cols-2'} gap-3`}>
        {onExportCompletePdf && (
          <button
            type="button"
            disabled={Boolean(exportBusy)}
            onClick={() => void runSummaryExport('pdf')}
            className="min-h-[48px] rounded-full bg-[var(--brand)] text-[var(--brand-fg)] font-semibold text-sm flex items-center justify-center gap-2 tactile-key-primary active:scale-95 transition disabled:opacity-60"
          >
            <FileText className="w-4 h-4" />
            <span>
              {exportBusy === 'pdf'
                ? isHi
                  ? 'PDF बन रही...'
                  : 'Creating PDF...'
                : isHi
                  ? 'A4 PDF डाउनलोड करें'
                  : 'Download A4 PDF'}
            </span>
          </button>
        )}
        <button
          type="button"
          disabled={Boolean(exportBusy)}
          onClick={() => void runSummaryExport('json')}
          className={`min-h-[48px] rounded-full font-semibold text-sm flex items-center justify-center gap-2 active:scale-95 transition disabled:opacity-60 ${
            onExportCompletePdf
              ? 'liquid-glass text-[var(--ink)]'
              : 'bg-[var(--brand)] text-[var(--brand-fg)] tactile-key-primary'
          }`}
        >
          <Download className="w-4 h-4" />
          <span>
            {exportBusy === 'json'
              ? isHi
                ? 'सेव हो रहा...'
                : 'Saving...'
              : isHi
                ? 'बैकअप फाइल सेव करें'
                : 'Export Backup File'}
          </span>
        </button>
        <button
          type="button"
          disabled={Boolean(exportBusy)}
          onClick={() => void runSummaryExport('csv')}
          className="min-h-[48px] rounded-full liquid-glass font-semibold text-sm text-[var(--ink)] flex items-center justify-center gap-2 active:scale-95 transition disabled:opacity-60"
        >
          <FileSpreadsheet className="w-4 h-4 text-[var(--ink)]" />
          <span>
            {exportBusy === 'csv'
              ? isHi
                ? 'बन रही है...'
                : 'Exporting...'
              : isHi
                ? 'CSV रिपोर्ट'
                : 'Export CSV Statement'}
          </span>
        </button>
      </div>
    </div>
  );
};

export const MultiDeviceView: React.FC<{
  verifiedPhone: string;
  mobileNumber: string;
  isBackupSignedIn?: boolean;
  lastBackupLabel?: string;
  language?: LanguageCode;
  isGuestMode?: boolean;
  onOpenCloudSync?: () => void;
  onBackupNow?: () => void;
  onRestoreBackup?: () => void;
  onBack: () => void;
}> = ({
  verifiedPhone,
  mobileNumber,
  isBackupSignedIn = false,
  lastBackupLabel,
  language = 'en',
  onOpenCloudSync,
  onBackupNow,
  onRestoreBackup,
  onBack,
}) => {
  const isHi = language === 'hi';
  const maskedPhone = maskContactIdentifier(mobileNumber);
  const maskedIdentity = maskContactIdentifier(verifiedPhone);
  return (
    <div className="max-w-xl mx-auto space-y-5 pb-8">
      <div className="flex items-center gap-2.5">
        <button
          type="button"
          onClick={onBack}
          aria-label={isHi ? 'सेटिंग में वापस' : 'Back to Settings'}
          className="w-11 h-11 rounded-full liquid-glass flex items-center justify-center text-[var(--ink)] active:scale-95 transition shrink-0"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <div>
          <h1 className="font-display text-2xl font-extrabold tracking-tight text-[var(--ink)]">
            {isHi ? 'Gmail बैकअप' : 'Gmail Backup'}
          </h1>
          <p className="text-xs font-medium text-[var(--ink-muted)]">
            {isHi ? 'फोन डेटा सुरक्षा और बैकअप स्थिति' : 'On-device storage and backup status'}
          </p>
        </div>
      </div>

      <div className="ios27-inset-group rounded-[22px] p-6 space-y-4">
        <div className="w-12 h-12 rounded-full bg-[var(--surface-subtle)] border border-[var(--glass-border)] text-[var(--ink)] flex items-center justify-center">
          <ShieldCheck className="w-6 h-6" />
        </div>
        <h2 className="font-display text-xl font-extrabold text-[var(--ink)]">
          {isBackupSignedIn
            ? isHi
              ? 'Gmail बैकअप जुड़ा हुआ है'
              : 'Gmail Backup Connected'
            : isHi
              ? 'डेटा सिर्फ आपके फोन में है'
              : 'Private On-Device Storage'}
        </h2>
        <p className="text-sm text-[var(--ink-muted)] leading-relaxed">
          {isHi
            ? 'आपका पूरा हिसाब केवल आपके फोन में सेव रहता है। नया फोन लेने या ऐप हटने पर Gmail बैकअप से सारा डेटा वापस आ जाता है।'
            : 'All your ledger entries stay privately on your phone. Connect Gmail Backup to easily restore your data if you ever switch or reset your phone.'}
        </p>

        <div className="rounded-2xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] p-4 space-y-2 text-sm">
          <div className="flex justify-between">
            <span className="text-[var(--ink-muted)]">{isHi ? 'बैकअप खाता' : 'Backup Account'}</span>
            <span className="font-bold text-[var(--ink)]">
              {isBackupSignedIn ? maskedIdentity || 'Gmail' : isHi ? 'जुड़ा नहीं' : 'Not Connected'}
            </span>
          </div>
          {lastBackupLabel && (
            <div className="flex justify-between">
              <span className="text-[var(--ink-muted)]">{isHi ? 'अंतिम बैकअप' : 'Last Backup'}</span>
              <span className="font-bold text-[var(--ink)]">{lastBackupLabel}</span>
            </div>
          )}
          <div className="flex justify-between">
            <span className="text-[var(--ink-muted)]">{isHi ? 'मोबाइल' : 'Mobile'}</span>
            <span className="font-bold font-tabular text-[var(--ink)]">
              {maskedPhone || (isHi ? 'सेट नहीं' : 'Not set')}
            </span>
          </div>
        </div>

        {isBackupSignedIn ? (
          <div className="grid grid-cols-2 gap-2.5">
            {onBackupNow && (
              <button
                type="button"
                onClick={onBackupNow}
                className="min-h-[48px] rounded-full bg-[var(--brand)] text-[var(--brand-fg)] font-semibold text-sm flex items-center justify-center gap-2 tactile-key-primary active:scale-95 transition"
              >
                <ShieldCheck className="w-4 h-4" />
                <span>{isHi ? 'अभी बैकअप लें' : 'Back Up Now'}</span>
              </button>
            )}
            {onRestoreBackup && (
              <button
                type="button"
                onClick={onRestoreBackup}
                className="min-h-[48px] rounded-full liquid-glass font-semibold text-sm text-[var(--ink)] flex items-center justify-center gap-2 active:scale-95 transition"
              >
                <RefreshCw className="w-4 h-4" />
                <span>{isHi ? 'वापस लाएं' : 'Restore'}</span>
              </button>
            )}
          </div>
        ) : (
          onOpenCloudSync && (
            <button
              type="button"
              onClick={onOpenCloudSync}
              className="w-full min-h-[48px] rounded-full bg-[var(--brand)] text-[var(--brand-fg)] font-semibold text-sm flex items-center justify-center gap-2 tactile-key-primary active:scale-95 transition"
            >
              <ShieldCheck className="w-4 h-4" />
              <span>{isHi ? 'Gmail बैकअप जोड़ें' : 'Connect Gmail Backup'}</span>
            </button>
          )
        )}
      </div>
    </div>
  );
};

interface NotificationsDrawerProps {
  open: boolean;
  items: AppNotificationItem[];
  language?: LanguageCode;
  onClose: () => void;
  onToggleRead: (id: string) => void;
  onToggleFav: (id: string) => void;
  onTriggerAction: (target: AppNotificationItem['targetAction']) => void;
}

export const NotificationsDrawer: React.FC<NotificationsDrawerProps> = ({
  open,
  items,
  language = 'en',
  onClose,
  onToggleRead,
  onToggleFav,
  onTriggerAction,
}) => {
  const prefersReducedMotion = useReducedMotion();
  const isHi = language === 'hi';
  const [tab, setTab] = useState<'all' | 'unread' | 'fav'>('all');

  const visible = items.filter((it) => {
    if (tab === 'unread') return !it.read;
    if (tab === 'fav') return it.fav;
    return true;
  });

  return (
    <DetentSheetOverlay
      open={open}
      onClose={onClose}
      title={isHi ? 'सूचनाएं' : 'Notifications'}
      subtitle={`${items.filter((i) => !i.read).length} ${isHi ? 'नई सूचनाएं' : 'unread alerts'}`}
      initialDetent="full"
    >
      <div className="space-y-4">
        <div className="relative grid grid-cols-3 rounded-2xl liquid-glass p-1">
          {(
            [
              { id: 'all', label: isHi ? 'सभी' : 'All' },
              { id: 'unread', label: isHi ? 'अपठित' : 'Unread' },
              { id: 'fav', label: isHi ? 'पसंदीदा' : 'Starred' },
            ] as const
          ).map((t) => {
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`relative min-h-[44px] rounded-xl text-xs font-extrabold z-10 transition-colors ${
                  active ? 'text-[var(--ink)]' : 'text-[var(--ink-muted)]'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId={prefersReducedMotion ? undefined : 'notifTabSeg'}
                    transition={SEG_SPRING}
                    className="absolute inset-0 rounded-xl bg-[var(--surface)] shadow-xs border border-[var(--glass-border)]"
                  />
                )}
                <span className="relative z-10">{t.label}</span>
              </button>
            );
          })}
        </div>

        <div className="space-y-2.5">
          {visible.length === 0 ? (
            <div className="py-12 text-center space-y-2">
              <Bell className="w-8 h-8 text-[var(--ink-muted)] mx-auto opacity-50" />
              <p className="text-sm font-bold text-[var(--ink-muted)]">
                {isHi ? 'कोई सूचना नहीं है।' : 'No notifications in this tab.'}
              </p>
            </div>
          ) : (
            <AnimatePresence mode="popLayout">
              {visible.map((item) => (
                <motion.div
                  layout={!prefersReducedMotion}
                  initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.96 }}
                  transition={SNAPPY_SPRING}
                  key={item.id}
                  className={`rounded-[22px] p-4 space-y-2.5 ${
                    item.read
                      ? 'ios27-ceramic-tile'
                      : 'ios27-inset-group ring-1 ring-[var(--brand-accent)]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-extrabold text-[var(--ink)]">{item.title}</h3>
                      <span className="text-[11px] text-[var(--ink-muted)]">{item.timeLabel}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => onToggleFav(item.id)}
                      aria-label="Star notification"
                      className="min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-amber-500 active:scale-95 transition"
                    >
                      <Star className={`w-4 h-4 ${item.fav ? 'fill-amber-400' : ''}`} />
                    </button>
                  </div>
                  <ul className="text-xs text-[var(--ink-muted)] space-y-1 list-disc list-inside">
                    {item.bullets.map((b, i) => (
                      <li key={i}>{b}</li>
                    ))}
                  </ul>
                  <div className="flex items-center justify-between pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        onToggleRead(item.id);
                        onTriggerAction(item.targetAction);
                        onClose();
                      }}
                      className="min-h-[44px] px-4 rounded-xl bg-[var(--brand)] text-[var(--brand-fg)] text-xs font-bold tactile-key-primary active:scale-95 transition"
                    >
                      {item.actionLabel}
                    </button>
                    {!item.read && (
                      <button
                        type="button"
                        onClick={() => onToggleRead(item.id)}
                        className="min-h-[44px] px-3 text-xs font-semibold text-[var(--ink-muted)] hover:underline"
                      >
                        {isHi ? 'पढ़ा गया' : 'Mark Read'}
                      </button>
                    )}
                  </div>
                </motion.div>
              ))}
            </AnimatePresence>
          )}
        </div>
      </div>
    </DetentSheetOverlay>
  );
};

export const HelpSupportView: React.FC<{
  language?: LanguageCode;
  diagnostics?: UnifiedAppPulse;
  fyLabel?: string;
  onExportCompletePdf?: () => Promise<void> | void;
  onBack: () => void;
}> = ({ language = 'en', diagnostics, fyLabel, onExportCompletePdf, onBack }) => {
  const isHi = language === 'hi';
  return (
    <div className="max-w-2xl mx-auto space-y-4 pb-36">
      <div className="flex items-center gap-2.5">
        <button
          type="button"
          onClick={onBack}
          aria-label={isHi ? 'सेटिंग में वापस' : 'Back to Settings'}
          className="w-11 h-11 rounded-full liquid-glass flex items-center justify-center text-[var(--ink)] active:scale-95 transition shrink-0"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <div>
          <h1 className="font-display text-2xl font-extrabold tracking-tight text-[var(--ink)]">
            {isHi ? 'मदद और गाइड' : 'Help & Voice Examples'}
          </h1>
          <p className="text-xs font-medium text-[var(--ink-muted)]">
            {isHi ? 'आवाज़ से एंट्री और इस्तेमाल की जानकारी' : 'Context-aware voice guide & system diagnostics'}
          </p>
        </div>
      </div>

      <div className="space-y-3">
        <div className="ios27-inset-group rounded-[22px] p-5 space-y-3">
          <div className="flex items-center gap-2.5 text-[var(--ink)] font-extrabold text-sm">
            <span className="w-9 h-9 rounded-full bg-[var(--surface-subtle)] border border-[var(--glass-border)] text-[var(--ink)] flex items-center justify-center shrink-0">
              <BookOpen className="w-4 h-4" />
            </span>
            <span>{isHi ? 'हर पेज के अनुसार आवाज़ कमांड' : 'Context-Aware Voice Examples'}</span>
          </div>
          <ul className="text-sm text-[var(--ink-muted)] space-y-2 list-disc list-inside leading-relaxed">
            {isHi ? (
              <>
                <li>&quot;शर्मा 2000 उधार&quot; → खाते में ₹2,000 उधार दर्ज करता है</li>
                <li>&quot;मोहन से 500 मिला&quot; → मोहन से ₹500 जमा दर्ज करता है</li>
                <li>&quot;विक्रम को 50000 2% ब्याज पर दिया&quot; → 2% मासिक ब्याज खाता खोलता है</li>
                <li>&quot;गेहूँ 1500 खाद&quot; → गेहूँ में ₹1,500 खाद खर्च दर्ज करता है</li>
                <li>&quot;रमेश को 500 अग्रिम दिया&quot; → मजदूर को ₹500 अग्रिम दर्ज करता है</li>
              </>
            ) : (
              <>
                <li>&quot;Sharma 2000 credit&quot; → Records ₹2,000 Credit Given in Ledger</li>
                <li>&quot;Mohan 500 received&quot; → Records ₹500 Payment Received from Mohan</li>
                <li>&quot;Vikram 50000 2% monthly interest lent&quot; → Opens Interest Book @ 2%/mo</li>
                <li>&quot;Wheat 1500 fertilizer&quot; → Logs ₹1,500 Fertilizer expense to Wheat</li>
                <li>&quot;Ramesh 500 advance&quot; → Records ₹500 farm worker advance</li>
              </>
            )}
          </ul>
        </div>

        {diagnostics && (
          <div className="ios27-inset-group rounded-[22px] p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 text-[var(--ink)] font-extrabold text-sm">
                <span className="w-9 h-9 rounded-full bg-[var(--surface-subtle)] border border-[var(--glass-border)] text-[var(--debit-green)] flex items-center justify-center shrink-0">
                  <Activity className="w-4 h-4" />
                </span>
                <span>{isHi ? 'लाइव ऐप स्टेटस' : 'Live On-Device Diagnostics'}</span>
              </div>
              {fyLabel && (
                <span className="px-2.5 py-0.5 rounded-full bg-[var(--surface-subtle)] border border-[var(--glass-border)] text-[10px] font-bold text-[var(--ink)]">
                  {fyLabel}
                </span>
              )}
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs font-tabular">
              <div className="rounded-xl bg-[var(--surface-subtle)] px-3 py-2">
                <p className="text-[10px] text-[var(--ink-muted)]">
                  {isHi ? 'कुल रिकॉर्ड' : 'Total Records'}
                </p>
                <p className="font-bold text-[var(--ink)]">{diagnostics.totalRecords}</p>
              </div>
              <div className="rounded-xl bg-[var(--surface-subtle)] px-3 py-2">
                <p className="text-[10px] text-[var(--ink-muted)]">
                  {isHi ? 'पार्टियाँ / लेनदेन' : 'Parties / Txns'}
                </p>
                <p className="font-bold text-[var(--ink)]">
                  {diagnostics.partiesCount} / {diagnostics.transactionsCount}
                </p>
              </div>
              <div className="rounded-xl bg-[var(--surface-subtle)] px-3 py-2">
                <p className="text-[10px] text-[var(--ink-muted)]">
                  {isHi ? 'ब्याज कर्ज / फसलें' : 'Interest Loans / Crops'}
                </p>
                <p className="font-bold text-[var(--ink)]">
                  {diagnostics.loansCount} / {diagnostics.cropsCount}
                </p>
              </div>
            </div>
            {onExportCompletePdf && (
              <button
                type="button"
                onClick={() => {
                  haptics.tap();
                  void onExportCompletePdf();
                }}
                className="w-full min-h-[44px] rounded-2xl bg-[var(--brand)] text-[var(--brand-fg)] text-xs font-bold inline-flex items-center justify-center gap-2 tactile-key-primary"
              >
                <FileText className="w-4 h-4" />
                <span>{isHi ? 'पूरा बही-खाता PDF डाउनलोड करें' : 'Download Complete Bahi PDF'}</span>
              </button>
            )}
          </div>
        )}

        <div className="ios27-inset-group rounded-[22px] p-5 space-y-3">
          <div className="flex items-center gap-2.5 text-[var(--ink)] font-extrabold text-sm">
            <span className="w-9 h-9 rounded-full bg-[var(--surface-subtle)] border border-[var(--glass-border)] text-[var(--ink)] flex items-center justify-center shrink-0">
              <ShieldCheck className="w-4 h-4" />
            </span>
            <span>{isHi ? '100% फोन पर सुरक्षित' : 'Private On-Device Suite'}</span>
          </div>
          <p className="text-sm text-[var(--ink-muted)] leading-relaxed">
            {isHi
              ? 'आपका पूरा खाता, ब्याज और खेती का हिसाब सिर्फ आपके फोन में सुरक्षित रहता है। बैकअप के लिए अपनी Gmail जोड़ सकते हैं।'
              : 'All your ledger, interest, and farm records stay privately on your phone, with optional Gmail backup.'}
          </p>
        </div>
      </div>
    </div>
  );
};

export const PinLockOverlay: React.FC<{
  expectedPin: string;
  uid: string;
  language?: LanguageCode;
  hasPasskey?: boolean;
  onVerifyPasskey?: () => Promise<boolean>;
  onUnlock: () => void;
  onForgotPin: () => Promise<void>;
}> = ({
  expectedPin,
  uid,
  language = 'en',
  hasPasskey = false,
  onVerifyPasskey,
  onUnlock,
  onForgotPin,
}) => {
  const isHi = language === 'hi';
  const prefersReducedMotion = useReducedMotion();
  const [entered, setEntered] = useState('');
  const [error, setError] = useState('');
  const [cooldownSec, setCooldownSec] = useState(() => getPinCooldownSeconds());
  const [shaking, setShaking] = useState(false);
  const [resetBusy, setResetBusy] = useState(false);
  const [passkeyBusy, setPasskeyBusy] = useState(false);
  const [scrambleEnabled] = useState(() => getScramblePinPadEnabled());
  const [keypadOrder] = useState<string[]>(() => {
    const base = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'];
    if (!getScramblePinPadEnabled()) return ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', '⌫'];
    const digits = [...base];
    for (let i = digits.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [digits[i], digits[j]] = [digits[j], digits[i]];
    }
    return [...digits.slice(0, 9), '', digits[9], '⌫'];
  });

  useEffect(() => {
    if (cooldownSec <= 0) return;
    const id = setInterval(() => {
      setCooldownSec(getPinCooldownSeconds());
    }, 1000);
    return () => clearInterval(id);
  }, [cooldownSec]);

  const handleDigit = async (d: string) => {
    const activeCooldown = getPinCooldownSeconds();
    if (activeCooldown > 0) {
      setCooldownSec(activeCooldown);
      return;
    }
    setError('');
    const next = (entered + d).slice(0, 4);
    setEntered(next);
    if (next.length === 4) {
      const ok = await verifyStoredPin(next, expectedPin, uid);
      if (ok) {
        resetPinGuard();
        haptics.success();
        onUnlock();
      } else {
        const res = recordPinFailure();
        setShaking(true);
        window.setTimeout(() => setShaking(false), 320);
        haptics.tap();
        if (res.cooldownSeconds > 0) {
          setCooldownSec(res.cooldownSeconds);
          setError(
            isHi
              ? `बहुत अधिक गलत प्रयास। ${res.cooldownSeconds} सेकंड के लिए लॉक।`
              : `Too many attempts. Locked for ${res.cooldownSeconds}s.`
          );
        } else {
          setError(
            res.remainingBeforeLock > 0
              ? isHi
                ? `गलत पिन (${res.remainingBeforeLock} प्रयास बाकी)।`
                : `Incorrect PIN (${res.remainingBeforeLock} tries left).`
              : isHi
                ? 'गलत पिन।'
                : 'Incorrect PIN.'
          );
        }
        setTimeout(() => setEntered(''), 260);
      }
    }
  };

  return (
    <div className="min-h-dvh spatial-shell-bg flex flex-col items-center justify-center p-6">
      <motion.div
        initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: 12 }}
        animate={
          prefersReducedMotion
            ? { opacity: 1 }
            : {
                opacity: 1,
                scale: 1,
                y: 0,
                x: shaking ? [0, -10, 10, -6, 6, 0] : 0,
              }
        }
        transition={{ type: 'spring', stiffness: 420, damping: 30, mass: 0.75 }}
        className="w-full max-w-xs rounded-[32px] ios-glass-thick p-6 text-center space-y-5"
      >
        <div className="mx-auto w-14 h-14 rounded-2xl ios-liquid-glass-regular text-[var(--ink)] flex items-center justify-center">
          <Lock className="w-7 h-7" strokeWidth={1.6} />
        </div>
        <div>
          <h1 className="font-display text-xl font-extrabold text-[var(--ink)]">
            {isHi ? '4 अंकों का ऐप पिन डालें' : 'Enter 4-Digit App PIN'}
          </h1>
          <p className="text-xs text-[var(--ink-muted)] mt-1">
            {isHi
              ? scrambleEnabled
                ? 'Ucred सुरक्षा लॉक · सुरक्षित कीपैड'
                : 'Ucred सुरक्षा लॉक'
              : scrambleEnabled
                ? 'Ucred Security Lock · Anti-Peep Keypad'
                : 'Ucred Security Lock'}
          </p>
        </div>

        <div className="flex justify-center gap-3">
          {[0, 1, 2, 3].map((idx) => (
            <span
              key={idx}
              className={`w-4 h-4 rounded-full transition-all ${
                entered.length > idx
                  ? 'bg-[var(--brand-accent)] scale-110 shadow-xs'
                  : 'bg-[var(--surface-subtle)]'
              }`}
            />
          ))}
        </div>

        {(error || cooldownSec > 0) && (
          <p className="text-xs font-bold text-[var(--credit-red)]">
            {cooldownSec > 0
              ? isHi
                ? `${cooldownSec} सेकंड बाद कोशिश करें`
                : `Try again in ${cooldownSec}s`
              : error}
          </p>
        )}

        <div className="grid grid-cols-3 gap-2.5">
          {keypadOrder.map((key, i) =>
            key === '' ? (
              <div key={`pin-spacer-${i}`} />
            ) : (
              <button
                key={`pin-digit-${key}`}
                type="button"
                disabled={cooldownSec > 0}
                onClick={() => {
                  haptics.tap();
                  if (key === '⌫') setEntered((p) => p.slice(0, -1));
                  else void handleDigit(key);
                }}
                className="min-h-[52px] rounded-2xl bg-[var(--surface-subtle)] text-lg font-extrabold font-tabular text-[var(--ink)] hover:bg-[var(--surface)] disabled:opacity-40 active:scale-95 transition"
              >
                {key}
              </button>
            )
          )}
        </div>

        {hasPasskey && onVerifyPasskey && (
          <button
            type="button"
            disabled={passkeyBusy || cooldownSec > 0}
            onClick={async () => {
              setError('');
              setPasskeyBusy(true);
              try {
                const ok = await onVerifyPasskey();
                if (!ok) {
                  setError(
                    isHi ? 'बायोमेट्रिक सत्यापन पूरा नहीं हुआ।' : 'Biometric verification did not complete.'
                  );
                } else {
                  resetPinGuard();
                  haptics.success();
                }
              } catch (err) {
                setError(
                  err instanceof Error
                    ? err.message
                    : isHi
                      ? 'बायोमेट्रिक अनलॉक रद्द किया गया।'
                      : 'Biometric unlock was cancelled.'
                );
              } finally {
                setPasskeyBusy(false);
              }
            }}
            className="w-full min-h-[46px] rounded-2xl bg-[var(--brand-tint)] text-[var(--brand-accent)] text-xs font-extrabold inline-flex items-center justify-center gap-2 disabled:opacity-50 active:scale-95 transition"
          >
            <Fingerprint className="w-4 h-4" />
            <span>
              {passkeyBusy
                ? isHi
                  ? 'बायोमेट्रिक जांच जारी...'
                  : 'Verifying Biometrics...'
                : isHi
                  ? 'पासकी से अनलॉक करें'
                  : 'Unlock with Passkey'}
            </span>
          </button>
        )}

        <button
          type="button"
          disabled={resetBusy}
          onClick={async () => {
            setError('');
            setResetBusy(true);
            try {
              await onForgotPin();
            } catch (err) {
              setError(
                err instanceof Error ? err.message : isHi ? 'सत्यापन विफल।' : 'Verification failed.'
              );
            } finally {
              setResetBusy(false);
            }
          }}
          className="min-h-[44px] px-2 text-xs font-bold text-[var(--brand-accent)] hover:underline disabled:opacity-50"
        >
          {resetBusy
            ? isHi
              ? 'सत्र सत्यापित हो रहा है...'
              : 'Verifying session...'
            : isHi
              ? 'पिन भूल गए? रीसेट / सत्यापित करें'
              : 'Forgot PIN? Reset / Verify'}
        </button>
      </motion.div>
    </div>
  );
};

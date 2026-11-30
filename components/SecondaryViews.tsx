'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  AlertTriangle,
  ArrowLeft,
  Bell,
  BookOpen,
  Building2,
  Check,
  ChevronRight,
  CloudUpload,
  Copy,
  CreditCard,
  Download,
  EyeOff,
  FileSpreadsheet,
  FileText,
  Fingerprint,
  HelpCircle,
  Laptop,
  Lock,
  LogOut,
  MessageCircle,
  Moon,
  QrCode,
  Share2,
  ShieldCheck,
  Shuffle,
  Smartphone,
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
  formatINR,
  formatINRCompact,
  formatLastBackupLabel,
  isValidGstNumber,
  isValidIndianMobile,
  isValidUpiId,
  maskContactIdentifier,
  verifyGstinChecksum,
  verifyStoredPin,
} from '@/lib/i18n';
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
import { DetentSheetOverlay } from './motion/DetentSheetOverlay';
import { APPLE_EASE, SNAPPY_SPRING, SPATIAL_SPRING } from './motion/SpatialMotionEngine';
import { PWAInstallButton } from './PwaControls';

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
        transition={SEG_SPRING}
        className="w-6 h-6 rounded-full bg-white shadow-sm"
      />
    </span>
  );
}

interface SettingsViewProps {
  appearance: AppearanceMode;
  resolvedAppearance?: 'light' | 'dark';
  accentTheme?: ThemeAccentId;
  mobileNumber: string;
  verifiedPhone: string;
  workspaceBadge?: string;
  business: Business;
  appLockPin: string;
  vaultMode?: 'auto' | 'pin';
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
  onOpenCloudSync?: () => void;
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
  onConfigureVaultMode?: (mode: 'auto' | 'pin', vaultPin?: string) => Promise<void>;
  onExportCsv: () => void;
  onExportJson: () => void;
  onRestoreJson: (file: File, options?: { mode?: 'merge' | 'replace' }) => Promise<void>;
  onClearAll: () => Promise<void>;
  onDeleteAccount: () => Promise<void>;
  onLogout: () => Promise<void>;
  onOpenLegal?: (tab?: 'terms' | 'privacy') => void;
  sunlightMode?: boolean;
  onToggleSunlightMode?: () => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  appearance,
  resolvedAppearance = 'light',
  mobileNumber,
  verifiedPhone,
  workspaceBadge,
  business,
  appLockPin,
  vaultMode = 'auto',
  isGuestMode = false,
  showBackButton = true,
  autoLockSeconds = 0,
  privacyCurtainEnabled = false,
  webAuthnSupported = false,
  passkeyEnabled = false,
  onOpenCloudSync,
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
  onConfigureVaultMode,
  onExportCsv,
  onExportJson,
  onRestoreJson,
  onClearAll,
  onDeleteAccount,
  onLogout,
  sunlightMode = false,
  onToggleSunlightMode,
}) => {
  const [activeSheet, setActiveSheet] = useState<
    | null
    | 'account'
    | 'security'
    | 'payments'
    | 'backup'
    | 'support'
    | 'clear-data'
    | 'delete-account'
  >(null);

  const [phoneInput, setPhoneInput] = useState(mobileNumber);
  const [upiInput, setUpiInput] = useState(business.upiId || '');
  const [pinInput, setPinInput] = useState('');
  const [vaultPinInput, setVaultPinInput] = useState('');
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
  const restoreRef = useRef<HTMLInputElement | null>(null);

  useBackStack(Boolean(activeSheet), () => {
    setDangerConfirmInput('');
    setActiveSheet(null);
  });

  const isDarkActive =
    appearance === 'dark' || (appearance === 'system' && resolvedAppearance === 'dark');
  const feedbackActive = soundEnabled || hapticsEnabled;

  const isPersonal = workspaceBadge === 'Personal';
  const isAgriculture = workspaceBadge === 'Agriculture';
  const isDefaultStoreName =
    !business.name ||
    business.name.trim() === 'My Store' ||
    business.name.trim() === 'Personal Profile' ||
    business.name.trim() === 'Farm Profile';
  const displayShopName = isPersonal
    ? (isDefaultStoreName ? 'Personal Vault' : business.name.trim())
    : isAgriculture
      ? (isDefaultStoreName ? 'My Farm' : business.name.trim())
      : (isDefaultStoreName ? 'Your Shop' : business.name.trim());
  const shopConfirmTarget = (
    isPersonal && isDefaultStoreName
      ? 'Personal Vault'
      : isAgriculture && isDefaultStoreName
        ? 'My Farm'
        : (business.name || 'My Store')
  ).trim();
  const maskedIdentity = maskContactIdentifier(verifiedPhone);
  const maskedShopMobile = maskContactIdentifier(mobileNumber);
  const lastBackupLabel = formatLastBackupLabel(lastBackupAtIso);

  const autoLockLabel =
    autoLockSeconds === 60
      ? '1m'
      : autoLockSeconds === 300
        ? '5m'
        : autoLockSeconds === 900
          ? '15m'
          : 'Off';

  const securityRightValue = appLockPin
    ? autoLockSeconds > 0
      ? `PIN · ${autoLockLabel}`
      : 'PIN On'
    : passkeyEnabled
      ? 'Passkey'
      : 'Off';

  const flash = (msg: string) => {
    setErrorMsg('');
    setStatusMsg(msg);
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
    flash(next ? 'Sound & haptics on' : 'Sound & haptics off');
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
            <span>Settings</span>
          </button>
        ) : (
          <div className="px-1">
            <h1 className="font-display text-2xl font-extrabold text-[var(--ink)] tracking-tight">
              Settings
            </h1>
          </div>
        )}

        {statusMsg && (
          <span className="text-xs font-bold px-3 py-1.5 rounded-full bg-[var(--debit-tint)] text-[var(--debit-green)]">
            {statusMsg}
          </span>
        )}
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="rounded-2xl bg-[var(--credit-tint)] px-4 py-3 text-xs font-bold text-[var(--credit-red)] flex items-center justify-between gap-2"
        >
          <span>{errorMsg}</span>
          <button
            type="button"
            onClick={() => setErrorMsg('')}
            aria-label="Dismiss error"
            className="min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Shop Identity Header & Compact Display/Sound Toggles */}
      <section className="ios27-inset-group rounded-[24px] p-3.5 space-y-3">
        <button
          type="button"
          onClick={() => {
            haptics.tap();
            if (isGuestMode && onOpenCloudSync) {
              onOpenCloudSync();
            } else {
              setSheetError('');
              setVaultPinInput('');
              setRecoveryKeyValue('');
              setRecoveryCopied(false);
              setActiveSheet('account');
            }
          }}
          className="w-full flex items-center justify-between gap-3 text-left active:scale-[0.99] transition"
        >
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-11 h-11 rounded-full bg-[var(--ink)] text-[var(--surface)] font-display font-extrabold text-base flex items-center justify-center shrink-0">
              {(displayShopName || 'U').charAt(0).toUpperCase()}
            </div>
            <div className="min-w-0">
              <p className="font-display text-base font-extrabold text-[var(--ink)] truncate">
                {displayShopName}
              </p>
              <p className="text-xs font-semibold text-[var(--ink-muted)] truncate">
                {isGuestMode
                  ? 'Local Vault · Tap to Sync Cloud'
                  : `Cloud Account${maskedIdentity ? ` · ${maskedIdentity}` : ''}`}
              </p>
            </div>
          </div>

          <span className="inline-flex items-center gap-1 text-xs font-bold text-[var(--ink)] shrink-0">
            {isGuestMode ? <span>Sign In</span> : null}
            <ChevronRight className="w-4 h-4 text-[var(--ink-muted)]" />
          </span>
        </button>

        {/* Compact Light/Dark Switch + Single Sound & Haptics Toggle */}
        <div className="pt-2.5 border-t border-[var(--glass-border)] flex items-center justify-between gap-2">
          <div
            role="group"
            aria-label="Theme"
            className="grid grid-cols-2 rounded-xl bg-[var(--surface-subtle)] p-0.5 border border-[var(--glass-border)] shrink-0"
          >
            <button
              type="button"
              onClick={() => {
                haptics.tap();
                void onChangeAppearance('light');
                flash('Light theme');
              }}
              className={`min-h-[36px] px-2.5 sm:px-3 rounded-[10px] text-[11px] sm:text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap transition ${
                !isDarkActive
                  ? 'bg-[var(--surface)] text-[var(--ink)] shadow-xs'
                  : 'text-[var(--ink-muted)]'
              }`}
            >
              <Sun className="w-3.5 h-3.5 shrink-0" />
              <span>Light</span>
            </button>
            <button
              type="button"
              onClick={() => {
                haptics.tap();
                void onChangeAppearance('dark');
                flash('Dark theme');
              }}
              className={`min-h-[36px] px-2.5 sm:px-3 rounded-[10px] text-[11px] sm:text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap transition ${
                isDarkActive
                  ? 'bg-[var(--surface)] text-[var(--ink)] shadow-xs'
                  : 'text-[var(--ink-muted)]'
              }`}
            >
              <Moon className="w-3.5 h-3.5 shrink-0" />
              <span>Dark</span>
            </button>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={feedbackActive}
            onClick={toggleSoundAndHaptics}
            className={`min-h-[38px] px-2.5 sm:px-3 rounded-xl border text-[11px] sm:text-xs font-bold inline-flex items-center gap-1.5 sm:gap-2 whitespace-nowrap shrink-0 transition active:scale-95 ${
              feedbackActive
                ? 'bg-[var(--surface)] border-[var(--glass-border)] text-[var(--ink)] shadow-xs'
                : 'bg-[var(--surface-subtle)] border-transparent text-[var(--ink-muted)]'
            }`}
          >
            <Volume2 className="w-3.5 h-3.5 shrink-0" />
            <span>Sounds &amp; Haptics</span>
            <span
              className={`w-2 h-2 rounded-full shrink-0 ${
                feedbackActive ? 'bg-[var(--debit-green)]' : 'bg-[var(--ink-muted)]/40'
              }`}
            />
          </button>
        </div>
      </section>

      {/* Group 1: Shop / Personal / Farm */}
      <div>
        <InsetSectionLabel>
          {isPersonal ? 'Personal' : isAgriculture ? 'Farm' : 'Shop'}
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
                  {isPersonal ? 'Profile' : isAgriculture ? 'Farm Profile' : 'Shop Profile'}
                </span>
              </span>
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--ink-muted)] shrink-0 max-w-[155px]">
                <span className="truncate">
                  {!isPersonal && !isAgriculture && business.gstNumber
                    ? business.gstNumber
                    : isAgriculture && business.category && business.category !== 'General Store'
                      ? business.category
                      : isDefaultStoreName
                        ? 'Set Name'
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
                UPI QR &amp; Mobile
              </span>
            </span>
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--ink-muted)] shrink-0 max-w-[155px]">
              <span className="truncate">
                {business.upiId || maskedShopMobile || 'Set Up'}
              </span>
              <ChevronRight className="w-4 h-4 shrink-0" />
            </span>
          </button>

          {isAgriculture && onToggleSunlightMode && (
            <button
              type="button"
              role="switch"
              aria-checked={sunlightMode}
              onClick={() => {
                haptics.tap();
                onToggleSunlightMode();
                flash(sunlightMode ? 'Outdoor Sunlight Mode off' : 'Outdoor Sunlight Mode on');
              }}
              className="w-full min-h-[54px] px-4 flex items-center justify-between gap-3 text-left hover:bg-[var(--surface-subtle)]/50 transition"
            >
              <span className="flex items-center gap-3 min-w-0">
                <span className="w-8 h-8 rounded-[9px] bg-[var(--surface-subtle)] border border-[var(--glass-border)] text-[var(--ink)] flex items-center justify-center shrink-0">
                  <Sun className="w-4 h-4" />
                </span>
                <span className="min-w-0">
                  <span className="block text-sm font-semibold text-[var(--ink)] truncate">
                    Outdoor Sunlight Mode
                  </span>
                  <span className="block text-[11px] text-[var(--ink-muted)] truncate">
                    High-contrast field &amp; mandi readability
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
        <InsetSectionLabel>Security</InsetSectionLabel>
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
                App Lock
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
              onClick={() => {
                const next = !privacyCurtainEnabled;
                haptics.tap();
                onTogglePrivacyCurtain(next);
                flash(next ? 'Privacy Curtain on' : 'Privacy Curtain off');
              }}
              className="w-full min-h-[54px] px-4 flex items-center justify-between gap-3 text-left"
            >
              <span className="flex items-center gap-3 min-w-0">
                <span className="w-8 h-8 rounded-[9px] bg-[var(--surface-subtle)] border border-[var(--glass-border)] text-[var(--ink)] flex items-center justify-center shrink-0">
                  <EyeOff className="w-4 h-4" />
                </span>
                <span className="text-sm font-semibold text-[var(--ink)] truncate">
                  Privacy Curtain
                </span>
              </span>
              <SpringSwitch checked={privacyCurtainEnabled} />
            </button>
          )}
        </section>
      </div>

      {/* Group 3: Data */}
      <div>
        <div className="flex items-center justify-between gap-2 px-2 pb-1.5">
          <p className="text-xs font-bold text-[var(--ink-muted)]">Data</p>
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
                <Download className="w-4 h-4" />
              </span>
              <span className="text-sm font-semibold text-[var(--ink)] truncate">
                Backup &amp; Restore
              </span>
            </span>
            <ChevronRight className="w-4 h-4 text-[var(--ink-muted)] shrink-0" />
          </button>

          <button
            type="button"
            onClick={() => {
              haptics.tap();
              onExportCsv();
              setLastBackupAtIso(recordLastBackupAt());
              flash('CSV exported');
            }}
            className="w-full min-h-[54px] px-4 flex items-center justify-between gap-3 text-left hover:bg-[var(--surface-subtle)]/50 transition"
          >
            <span className="flex items-center gap-3 min-w-0">
              <span className="w-8 h-8 rounded-[9px] bg-[var(--surface-subtle)] border border-[var(--glass-border)] text-[var(--ink)] flex items-center justify-center shrink-0">
                <FileSpreadsheet className="w-4 h-4" />
              </span>
              <span className="text-sm font-semibold text-[var(--ink)] truncate">
                Export CSV
              </span>
            </span>
            <ChevronRight className="w-4 h-4 text-[var(--ink-muted)] shrink-0" />
          </button>
        </section>
      </div>

      {/* Group 4: Help */}
      <div>
        <InsetSectionLabel>Help</InsetSectionLabel>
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
                  Help &amp; Voice Examples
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
                Support
              </span>
            </span>
            <ChevronRight className="w-4 h-4 text-[var(--ink-muted)] shrink-0" />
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
                      className="hover:underline font-semibold text-[var(--ink)]"
                    >
                      Privacy Policy
                    </button>
                    <span className="text-[var(--ink-muted)]">·</span>
                    <button
                      type="button"
                      onClick={() => {
                        haptics.tap();
                        onOpenLegal('terms');
                      }}
                      className="hover:underline font-semibold text-[var(--ink)]"
                    >
                      Terms
                    </button>
                  </>
                ) : (
                  <>
                    <Link href="/privacy" className="hover:underline">
                      Privacy
                    </Link>
                    <span className="text-[var(--ink-muted)]">·</span>
                    <Link href="/terms" className="hover:underline">
                      Terms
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

      {/* Isolated Danger Zone (Separated far from Backup) */}
      <div className="pt-4">
        <p className="px-2 pb-1.5 text-xs font-bold text-[var(--credit-red)]">Danger Zone</p>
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
                {isPersonal
                  ? 'Reset Personal Data'
                  : isAgriculture
                    ? 'Reset Farm Data'
                    : 'Reset Shop Data'}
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
                Delete Account
              </span>
            </span>
            <ChevronRight className="w-4 h-4 text-[var(--credit-red)] shrink-0" />
          </button>
        </section>
      </div>

      {/* Sheet 1: Cloud Account & Recovery (Quietly holds Recovery Key + Sign Out) */}
      <DetentSheetOverlay
        open={activeSheet === 'account'}
        onClose={() => setActiveSheet(null)}
        title="Cloud Account"
        subtitle={maskedIdentity || displayShopName}
        initialDetent="peek"
        allowDetentToggle={false}
      >
        <div className="space-y-4">
          {onGetRecoveryKey && (
            <div className="rounded-2xl bg-[var(--app-bg)] p-3.5 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-extrabold text-[var(--ink)]">Offline Recovery Key</p>
                  <p className="text-[11px] text-[var(--ink-muted)]">
                    Save offline to restore your account on any device
                  </p>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    haptics.tap();
                    const key = recoveryKeyValue || (await onGetRecoveryKey());
                    setRecoveryKeyValue(key);
                    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
                      await navigator.clipboard.writeText(key).catch(() => {});
                      setRecoveryCopied(true);
                      setTimeout(() => setRecoveryCopied(false), 2500);
                    }
                  }}
                  className="min-h-[44px] px-3.5 rounded-xl bg-[var(--brand)] text-[var(--brand-fg)] text-xs font-extrabold inline-flex items-center gap-1.5 shrink-0 active:scale-95 transition"
                >
                  {recoveryCopied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{recoveryCopied ? 'Copied' : recoveryKeyValue ? 'Copy' : 'Reveal'}</span>
                </button>
              </div>
              {recoveryKeyValue && (
                <p className="rounded-xl bg-[var(--surface)] px-3 py-2 text-[11px] font-mono font-bold text-[var(--ink)] break-all select-all">
                  {recoveryKeyValue}
                </p>
              )}
            </div>
          )}

          {!isGuestMode && onConfigureVaultMode && (
            <div className="ios27-inset-group rounded-2xl divide-y divide-[var(--glass-border)] overflow-hidden">
              <button
                type="button"
                disabled={busyAction === 'e2ee'}
                onClick={() =>
                  void runSafely(
                    'e2ee',
                    () => onConfigureVaultMode('auto'),
                    'Auto unlock active',
                    true
                  )
                }
                className="w-full p-3.5 flex items-center justify-between gap-3 text-left"
              >
                <div>
                  <p className="text-sm font-bold text-[var(--ink)]">Auto-Unlock Vault</p>
                  <p className="text-[11px] text-[var(--ink-muted)]">
                    Instant unlock on signed-in devices
                  </p>
                </div>
                <span
                  className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 ${
                    vaultMode === 'auto'
                      ? 'bg-[var(--brand)] text-[var(--brand-fg)]'
                      : 'border-2 border-[var(--surface-border)]'
                  }`}
                >
                  {vaultMode === 'auto' && <Check className="w-3 h-3 stroke-[3]" />}
                </span>
              </button>

              <div className="p-3.5 space-y-2.5">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-bold text-[var(--ink)]">Secret Recovery PIN</p>
                    <p className="text-[11px] text-[var(--ink-muted)]">
                      Require secret PIN when signing in on a new phone
                    </p>
                  </div>
                  {vaultMode === 'pin' && (
                    <span className="w-5 h-5 rounded-full bg-[var(--brand)] text-[var(--brand-fg)] flex items-center justify-center shrink-0">
                      <Check className="w-3 h-3 stroke-[3]" />
                    </span>
                  )}
                </div>

                <div className="flex gap-2">
                  <input
                    type="password"
                    value={vaultPinInput}
                    onChange={(e) => setVaultPinInput(e.target.value)}
                    placeholder="Enter 4+ char PIN"
                    className="flex-1 min-h-[44px] rounded-xl bg-[var(--surface-subtle)] px-3 text-sm font-bold text-[var(--ink)] outline-none focus:ring-2 focus:ring-[var(--brand-accent)]"
                  />
                  <button
                    type="button"
                    disabled={busyAction === 'e2ee'}
                    onClick={() => {
                      if (vaultPinInput.trim().length < 4) {
                        setSheetError('Vault PIN must be at least 4 characters or digits.');
                        return;
                      }
                      void runSafely(
                        'e2ee',
                        async () => {
                          await onConfigureVaultMode('pin', vaultPinInput.trim());
                          setVaultPinInput('');
                        },
                        'Vault PIN enabled',
                        true
                      );
                    }}
                    className="min-h-[44px] px-4 rounded-xl bg-[var(--brand)] text-[var(--brand-fg)] text-xs font-extrabold disabled:opacity-60"
                  >
                    {busyAction === 'e2ee' ? '...' : 'Save'}
                  </button>
                </div>
              </div>
            </div>
          )}

          {sheetError && <p className="text-xs font-bold text-[var(--credit-red)]">{sheetError}</p>}

          {!isGuestMode && (
            <button
              type="button"
              onClick={() =>
                void runSafely('logout', onLogout, 'Signed out to Guest Vault', true)
              }
              className="w-full min-h-[48px] rounded-2xl bg-[var(--credit-tint)] text-[var(--credit-red)] text-sm font-extrabold inline-flex items-center justify-center gap-2 active:scale-[0.98] transition"
            >
              <LogOut className="w-4 h-4" />
              <span>Sign Out</span>
            </button>
          )}
        </div>
      </DetentSheetOverlay>

      {/* Sheet 2: App Lock (Passcode, Auto-Lock, Scrambled Pad, Biometrics) */}
      <DetentSheetOverlay
        open={activeSheet === 'security'}
        onClose={() => setActiveSheet(null)}
        title="App Lock"
        subtitle={appLockPin ? 'Passcode Active' : 'Passcode Off'}
        initialDetent="peek"
        allowDetentToggle={false}
      >
        <div className="space-y-4">
          <div className="space-y-2">
            <label className="block text-xs font-bold text-[var(--ink-muted)]">
              4-Digit App Passcode
            </label>
            <input
              type="password"
              inputMode="numeric"
              maxLength={4}
              value={pinInput}
              onChange={(e) => setPinInput(e.target.value.replace(/\D/g, '').slice(0, 4))}
              placeholder={appLockPin ? 'Enter new 4-digit PIN' : 'e.g. 1234'}
              className="w-full min-h-[50px] rounded-2xl bg-[var(--surface-subtle)] px-4 text-center text-base sm:text-2xl font-extrabold font-tabular tracking-wider sm:tracking-[0.3em] text-[var(--ink)] outline-none focus:ring-2 focus:ring-[var(--brand-accent)] whitespace-nowrap overflow-hidden text-ellipsis"
            />
            <div className="flex gap-2">
              <button
                type="button"
                disabled={busyAction === 'pin'}
                onClick={() => {
                  if (pinInput.length !== 4) {
                    setSheetError('PIN must be exactly 4 digits.');
                    return;
                  }
                  void runSafely(
                    'pin',
                    async () => {
                      await onSavePin(pinInput);
                      setPinInput('');
                    },
                    '4-Digit PIN saved',
                    true
                  );
                }}
                className="flex-1 min-h-[46px] rounded-2xl bg-[var(--brand)] text-[var(--brand-fg)] font-extrabold text-sm tactile-key-primary disabled:opacity-60"
              >
                {busyAction === 'pin' ? 'Saving...' : appLockPin ? 'Update PIN' : 'Enable PIN'}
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
                      'App PIN disabled',
                      true
                    )
                  }
                  className="min-h-[46px] px-4 rounded-2xl bg-[var(--credit-tint)] text-[var(--credit-red)] font-extrabold text-xs"
                >
                  Turn Off
                </button>
              )}
            </div>
          </div>

          {onChangeAutoLockSeconds && (
            <div className="space-y-2 pt-2 border-t border-[var(--surface-border)]">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-2 text-xs font-bold text-[var(--ink)]">
                  <Timer className="w-3.5 h-3.5 text-[var(--ink)]" />
                  <span>Idle Auto-Lock</span>
                </span>
                <span className="text-[11px] font-semibold text-[var(--ink-muted)]">
                  {appLockPin ? autoLockLabel : 'Requires PIN'}
                </span>
              </div>
              <div className="grid grid-cols-4 gap-1.5 rounded-2xl liquid-glass p-1">
                {(
                  [
                    { sec: 0, label: 'Off' },
                    { sec: 60, label: '1m' },
                    { sec: 300, label: '5m' },
                    { sec: 900, label: '15m' },
                  ] as const
                ).map((opt) => {
                  const selected = autoLockSeconds === opt.sec;
                  return (
                    <button
                      key={opt.sec}
                      type="button"
                      onClick={() => {
                        haptics.tap();
                        onChangeAutoLockSeconds(opt.sec);
                        flash(opt.sec === 0 ? 'Auto-lock off' : `Auto-lock ${opt.label}`);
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
            onClick={() => {
              const next = setScramblePinPadEnabled(!scramblePinPad);
              setScramblePinPadState(next);
              haptics.tap();
              flash(next ? 'Anti-peep keypad on' : 'Standard keypad');
            }}
            className="w-full pt-3 border-t border-[var(--surface-border)] flex items-center justify-between gap-3 text-left"
          >
            <span className="flex items-center gap-2.5 min-w-0">
              <Shuffle className="w-4 h-4 text-[var(--ink)] shrink-0" />
              <span className="min-w-0">
                <span className="block text-sm font-bold text-[var(--ink)]">
                  Scrambled Keypad
                </span>
                <span className="block text-[11px] text-[var(--ink-muted)]">
                  Shuffle digits on lock screen to prevent shoulder surfing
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
              onClick={() =>
                void runSafely(
                  'passkey',
                  async () => {
                    await onTogglePasskey(!passkeyEnabled);
                  },
                  passkeyEnabled ? 'Biometric Passkey removed' : 'Biometric Passkey enabled'
                )
              }
              className="w-full pt-3 border-t border-[var(--surface-border)] flex items-center justify-between gap-3 text-left disabled:opacity-60"
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <Fingerprint className="w-4 h-4 text-[var(--ink)] shrink-0" />
                <span className="text-sm font-bold text-[var(--ink)]">
                  Fingerprint / Face Unlock
                </span>
              </span>
              <SpringSwitch checked={passkeyEnabled} />
            </button>
          )}

          {sheetError && <p className="text-xs font-bold text-[var(--credit-red)]">{sheetError}</p>}
        </div>
      </DetentSheetOverlay>

      {/* Sheet 3: Backup & Restore */}
      <DetentSheetOverlay
        open={activeSheet === 'backup'}
        onClose={() => setActiveSheet(null)}
        title="Backup & Restore"
        subtitle={lastBackupLabel}
        initialDetent="peek"
        allowDetentToggle={false}
      >
        <div className="space-y-4">
          <div className="rounded-xl bg-[var(--surface-subtle)] px-3.5 py-2.5 flex items-center justify-between text-xs">
            <span className="font-semibold text-[var(--ink-muted)]">Status</span>
            <span className="font-bold text-[var(--ink)] font-tabular">{lastBackupLabel}</span>
          </div>

          <button
            type="button"
            onClick={() => {
              haptics.tap();
              onExportJson();
              setLastBackupAtIso(recordLastBackupAt());
              flash('JSON backup downloaded');
              setActiveSheet(null);
            }}
            className="w-full min-h-[48px] rounded-2xl bg-[var(--brand)] text-[var(--brand-fg)] font-extrabold text-sm inline-flex items-center justify-center gap-2 tactile-key-primary"
          >
            <Download className="w-4 h-4" />
            <span>Download JSON Backup</span>
          </button>

          <div className="pt-3 border-t border-[var(--glass-border)] space-y-2.5">
            <p className="text-xs font-bold text-[var(--ink-muted)]">Restore Mode</p>
            <div className="grid grid-cols-2 gap-1.5 rounded-2xl liquid-glass p-1">
              {(
                [
                  { id: 'merge', label: 'Merge with Current' },
                  { id: 'replace', label: 'Replace Shop Data' },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => {
                    haptics.tap();
                    setRestoreMode(m.id);
                  }}
                  className={`min-h-[44px] rounded-xl text-xs font-extrabold transition ${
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
              className="w-full min-h-[48px] rounded-2xl bg-[var(--surface-subtle)] text-[var(--ink)] font-extrabold text-sm inline-flex items-center justify-center gap-2 disabled:opacity-60"
            >
              <Upload className="w-4 h-4" />
              <span>
                {busyAction === 'restore' ? 'Restoring...' : 'Select Backup JSON File'}
              </span>
            </button>
            <input
              ref={restoreRef}
              type="file"
              accept="application/json"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                e.target.value = '';
                if (!file) return;
                await runSafely(
                  'restore',
                  () => onRestoreJson(file, { mode: restoreMode }),
                  `Backup restored (${restoreMode})`,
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
        title="UPI QR & Mobile"
        subtitle={
          isPersonal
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
              {isPersonal ? 'Your Mobile Number' : isAgriculture ? 'Farmer Mobile Number' : 'Shop Mobile Number'}
            </label>
            <div className="flex gap-2">
              <input
                type="tel"
                maxLength={10}
                value={phoneInput}
                onChange={(e) => setPhoneInput(e.target.value.replace(/\D/g, '').slice(0, 10))}
                placeholder="Enter 10-digit mobile"
                className="flex-1 min-h-[46px] rounded-xl bg-[var(--surface-subtle)] px-3.5 text-sm font-bold font-tabular text-[var(--ink)] outline-none focus:ring-2 focus:ring-[var(--brand-accent)]"
              />
              <button
                type="button"
                disabled={busyAction === 'mobile'}
                onClick={() => {
                  if (phoneInput && !isValidIndianMobile(phoneInput)) {
                    setSheetError('Enter a valid 10-digit Indian mobile number.');
                    return;
                  }
                  void runSafely(
                    'mobile',
                    () => onSaveMobile(phoneInput),
                    'Mobile number updated'
                  );
                }}
                className="min-h-[46px] px-4 rounded-xl bg-[var(--brand)] text-[var(--brand-fg)] text-xs font-bold"
              >
                Save
              </button>
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-bold text-[var(--ink-muted)]">
              {isPersonal || isAgriculture ? 'UPI ID (VPA)' : 'Shop UPI ID (VPA)'}
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={upiInput}
                onChange={(e) => setUpiInput(e.target.value)}
                placeholder={isPersonal || isAgriculture ? 'yourname@okicici' : 'shopname@okicici'}
                className="flex-1 min-h-[46px] rounded-xl bg-[var(--surface-subtle)] px-3.5 text-sm font-bold text-[var(--ink)] outline-none focus:ring-2 focus:ring-[var(--brand-accent)]"
              />
              <button
                type="button"
                disabled={busyAction === 'upi'}
                onClick={() => {
                  const clean = upiInput.trim();
                  if (!isValidUpiId(clean)) {
                    setSheetError('Invalid UPI ID format. Example: shopname@okicici');
                    return;
                  }
                  void runSafely('upi', () => onSaveUpiId(clean), 'UPI ID saved', true);
                }}
                className="min-h-[46px] px-4 rounded-xl bg-[var(--brand)] text-[var(--brand-fg)] text-xs font-bold inline-flex items-center gap-1"
              >
                <QrCode className="w-3.5 h-3.5" />
                <span>Save UPI</span>
              </button>
            </div>
          </div>

          {business.upiId && (
            <div className="rounded-2xl bg-[var(--app-bg)] p-4 flex items-center gap-4">
              <div className="p-2 bg-white rounded-xl shrink-0">
                <QRCodeSVG value={buildUpiUri(business.upiId, displayShopName)} size={72} />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-extrabold text-[var(--ink)] truncate">
                  {business.upiId}
                </p>
                <p className="text-[11px] text-[var(--ink-muted)] leading-snug mt-0.5">
                  Included automatically on WhatsApp reminders &amp; bills.
                </p>
              </div>
            </div>
          )}

          {sheetError && <p className="text-xs font-bold text-[var(--credit-red)]">{sheetError}</p>}
        </div>
      </DetentSheetOverlay>

      {/* Sheet 5: Support (Privacy-safe: zero personal email/mobile shown on screen) */}
      <DetentSheetOverlay
        open={activeSheet === 'support'}
        onClose={() => setActiveSheet(null)}
        title="Support"
        subtitle="Ucred Help Desk"
        initialDetent="peek"
        allowDetentToggle={false}
      >
        <div className="space-y-3">
          <div className="rounded-2xl bg-[var(--surface-subtle)] p-4 space-y-1.5 text-xs">
            <p className="font-bold text-[var(--ink)]">App Version: v1.0.0</p>
            <p className="text-[var(--ink-muted)] leading-relaxed">
              Your ledger is protected with AES-256 encryption. Always download a JSON backup before resetting device data.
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
              <span>Voice Commands &amp; User Guide</span>
            </button>
          )}

          <a
            href={`https://wa.me/?text=${encodeURIComponent(
              `Ucred Support Request (${displayShopName} · v1.0.0): `
            )}`}
            target="_blank"
            rel="noopener noreferrer"
            className="w-full min-h-[48px] rounded-2xl bg-[var(--brand)] text-[var(--brand-fg)] text-xs font-extrabold inline-flex items-center justify-center gap-2 tactile-key-primary"
          >
            <MessageCircle className="w-4 h-4" />
            <span>Message on WhatsApp</span>
          </a>

          <Link
            href="/delete-account"
            className="block text-center text-xs font-semibold text-[var(--ink-muted)] hover:underline pt-1"
          >
            Data Deletion Policy
          </Link>
        </div>
      </DetentSheetOverlay>

      {/* Sheet 6: Confirm Reset Workspace Data */}
      <DetentSheetOverlay
        open={activeSheet === 'clear-data'}
        onClose={() => {
          setDangerConfirmInput('');
          setActiveSheet(null);
        }}
        title={isPersonal ? 'Reset Personal Data' : isAgriculture ? 'Reset Farm Data' : 'Reset Shop Data'}
        subtitle={displayShopName}
        initialDetent="peek"
        allowDetentToggle={false}
      >
        <div className="space-y-4">
          <div className="rounded-2xl bg-[var(--credit-tint)] p-4 text-xs font-bold text-[var(--credit-red)] leading-relaxed">
            {isAgriculture
              ? 'This will permanently erase all dealers, buyers, and synced entries for '
              : isPersonal
                ? 'This will permanently erase all contacts and entries for '
                : 'This will permanently erase all parties, entries, bills, cashbook, staff logs, and stock items for '}
            <span className="underline">{shopConfirmTarget}</span>. Export a JSON backup first.
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-bold text-[var(--ink-muted)]">
              Type <span className="text-[var(--ink)]">&quot;{shopConfirmTarget}&quot;</span> to confirm
            </label>
            <input
              type="text"
              value={dangerConfirmInput}
              onChange={(e) => setDangerConfirmInput(e.target.value)}
              placeholder={shopConfirmTarget}
              autoComplete="off"
              className="w-full min-h-[46px] rounded-xl bg-[var(--surface-subtle)] px-3.5 text-sm font-bold text-[var(--ink)] outline-none focus:ring-2 focus:ring-[var(--credit-red)]"
            />
          </div>

          {sheetError && <p className="text-xs font-bold text-[var(--credit-red)]">{sheetError}</p>}

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              disabled={busyAction === 'clear' || dangerConfirmInput.trim() !== shopConfirmTarget}
              onClick={() =>
                void runSafely(
                  'clear',
                  async () => {
                    await onClearAll();
                    setDangerConfirmInput('');
                  },
                  isAgriculture ? 'Farm data cleared' : isPersonal ? 'Personal data cleared' : 'All shop data cleared',
                  true
                )
              }
              className="min-h-[48px] rounded-2xl bg-[var(--credit-red)] text-white text-xs font-extrabold disabled:opacity-40 transition"
            >
              {busyAction === 'clear'
                ? 'Resetting...'
                : isAgriculture
                  ? 'Reset Farm Data'
                  : isPersonal
                    ? 'Reset Personal Data'
                    : 'Reset Shop Data'}
            </button>
            <button
              type="button"
              onClick={() => {
                setDangerConfirmInput('');
                setActiveSheet(null);
              }}
              className="min-h-[48px] rounded-2xl bg-[var(--surface-subtle)] text-xs font-bold text-[var(--ink)]"
            >
              Cancel
            </button>
          </div>
        </div>
      </DetentSheetOverlay>

      {/* Sheet 7: Confirm Delete Account (Requires typing Shop Name) */}
      <DetentSheetOverlay
        open={activeSheet === 'delete-account'}
        onClose={() => {
          setDangerConfirmInput('');
          setActiveSheet(null);
        }}
        title="Delete Account"
        subtitle="Permanent Action"
        initialDetent="peek"
        allowDetentToggle={false}
      >
        <div className="space-y-4">
          <div className="rounded-2xl bg-[var(--credit-tint)] p-4 text-xs font-bold text-[var(--credit-red)] leading-relaxed">
            {isGuestMode
              ? 'Permanently deletes your local vault, settings, and all ledger entries on this device.'
              : 'Permanently deletes all shops, vaults, ledger entries, and your cloud account.'}
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-bold text-[var(--ink-muted)]">
              Type <span className="text-[var(--ink)]">&quot;{shopConfirmTarget}&quot;</span> to confirm
            </label>
            <input
              type="text"
              value={dangerConfirmInput}
              onChange={(e) => setDangerConfirmInput(e.target.value)}
              placeholder={shopConfirmTarget}
              autoComplete="off"
              className="w-full min-h-[46px] rounded-xl bg-[var(--surface-subtle)] px-3.5 text-sm font-bold text-[var(--ink)] outline-none focus:ring-2 focus:ring-[var(--credit-red)]"
            />
          </div>

          {sheetError && <p className="text-xs font-bold text-[var(--credit-red)]">{sheetError}</p>}

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              disabled={
                busyAction === 'delete-account' ||
                dangerConfirmInput.trim() !== shopConfirmTarget
              }
              onClick={() =>
                void runSafely(
                  'delete-account',
                  async () => {
                    await onDeleteAccount();
                    setDangerConfirmInput('');
                  },
                  isGuestMode ? 'Local vault deleted' : undefined,
                  true
                )
              }
              className="min-h-[48px] rounded-2xl bg-[var(--credit-red)] text-white text-xs font-extrabold disabled:opacity-40 transition"
            >
              {busyAction === 'delete-account' ? 'Deleting...' : 'Delete Forever'}
            </button>
            <button
              type="button"
              onClick={() => {
                setDangerConfirmInput('');
                setActiveSheet(null);
              }}
              className="min-h-[48px] rounded-2xl bg-[var(--surface-subtle)] text-xs font-bold text-[var(--ink)]"
            >
              Cancel
            </button>
          </div>
        </div>
      </DetentSheetOverlay>
    </div>
  );
};

interface BusinessProfileViewProps {
  business: Business;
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
  isPersonal = false,
  isAgriculture = false,
  canDeleteBusiness = false,
  onBack,
  onSave,
  onDeleteBusiness,
}) => {
  const isDefaultStore =
    !business.name ||
    business.name.trim() === 'My Store' ||
    business.name.trim() === 'My Shop' ||
    business.name.trim() === 'Personal Profile' ||
    business.name.trim() === 'Farm Profile';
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
  const [saving, setSaving] = useState(false);
  const [savedToast, setSavedToast] = useState(false);
  const [formError, setFormError] = useState('');
  const [confirmDeleteBiz, setConfirmDeleteBiz] = useState(false);
  const [deletingBiz, setDeletingBiz] = useState(false);
  const [showCardModal, setShowCardModal] = useState(false);

  useBackStack(showCardModal, () => setShowCardModal(false));
  const gstCheck = verifyGstinChecksum(gstNumber);

  const isNonRetail = isPersonal || isAgriculture;
  const cardDisplayName = isPersonal
    ? name.trim() || 'Personal Profile'
    : isAgriculture
      ? name.trim() || 'Farm Profile'
      : name.trim() || 'My Shop';

  const farmAreaDisplay = farmLandArea.trim()
    ? `${farmLandArea.trim()} ${farmLandUnit}`
    : '';

  const handleSave = async () => {
    setFormError('');
    if (phone && !isValidIndianMobile(phone)) {
      setFormError('Enter a valid 10-digit Indian mobile number.');
      return;
    }
    if (!isNonRetail && gstNumber && !isValidGstNumber(gstNumber)) {
      setFormError('GSTIN must be 15 valid characters (e.g. 27AABCU9603R1ZM).');
      return;
    }
    if (upiId && !isValidUpiId(upiId)) {
      setFormError(
        isNonRetail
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
      });
      setSavedToast(true);
      setTimeout(() => setSavedToast(false), 2500);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to save profile.');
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
            aria-label="Back to Settings"
            className="w-11 h-11 rounded-full liquid-glass flex items-center justify-center text-[var(--ink)] active:scale-95 transition shrink-0"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <h1 className="font-display text-2xl font-extrabold tracking-tight text-[var(--ink)]">
              {isPersonal ? 'Personal Profile' : isAgriculture ? 'Farm Profile' : 'Shop Profile'}
            </h1>
            <p className="text-xs font-medium text-[var(--ink-muted)]">
              {isPersonal
                ? 'Your personal details and UPI payment card'
                : isAgriculture
                  ? 'Farmer name, village, land area and UPI details'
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
          <span>Share Card</span>
        </button>
      </div>

      {/* Profile / Farm / Business Card Preview */}
      <div className="ios27-pass-indigo rounded-[22px] p-5 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-full bg-white/15 flex items-center justify-center font-extrabold text-xl">
              {cardDisplayName.charAt(0).toUpperCase()}
            </div>
            <div>
              <h2 className="font-display text-xl font-extrabold">{cardDisplayName}</h2>
              <p className="text-xs opacity-90">
                {isPersonal
                  ? about.trim() || 'Personal Ledger'
                  : isAgriculture
                    ? [farmAreaDisplay, address.trim()].filter(Boolean).join(' · ') || 'Agriculture & Farming'
                    : `${category || 'General Store'} · ${businessType || 'Retail'}`}
              </p>
            </div>
          </div>
          {isPersonal ? (
            <User className="w-6 h-6 opacity-80" />
          ) : isAgriculture ? (
            <Sprout className="w-6 h-6 opacity-80" />
          ) : (
            <Building2 className="w-6 h-6 opacity-80" />
          )}
        </div>
        <div className="text-xs space-y-1 opacity-95 pt-2">
          {phone && <p className="font-tabular">Mobile: +91 {phone}</p>}
          {!isNonRetail && gstNumber && <p className="font-tabular">GSTIN: {gstNumber}</p>}
          {upiId && <p className="font-tabular">UPI: {upiId}</p>}
          {address && !isAgriculture && <p>{address}</p>}
          {isAgriculture && about && <p>{about}</p>}
        </div>
      </div>

      {/* Profile Form */}
      <div className="ios27-inset-group rounded-[22px] p-5 space-y-3.5">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div>
            <label className="block text-xs font-bold text-[var(--ink-muted)] mb-1">
              {isPersonal ? 'Full Name' : isAgriculture ? 'Farmer Name' : 'Business / Shop Name'}
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={
                isPersonal
                  ? 'Enter your full name'
                  : isAgriculture
                    ? 'Enter farmer name'
                    : 'Enter shop name'
              }
              className="w-full min-h-[44px] rounded-2xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] px-3.5 text-sm font-bold text-[var(--ink)] outline-none focus:ring-2 focus:ring-[var(--brand)]"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-[var(--ink-muted)] mb-1">
              Mobile Number
            </label>
            <input
              type="tel"
              maxLength={10}
              value={phone}
              onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
              placeholder="10-digit mobile number"
              className="w-full min-h-[44px] rounded-2xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] px-3.5 text-sm font-tabular font-bold text-[var(--ink)] outline-none focus:ring-2 focus:ring-[var(--brand)]"
            />
          </div>
          {!isNonRetail && (
            <div>
              <label className="block text-xs font-bold text-[var(--ink-muted)] mb-1">
                GST Number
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
                Total Land Area
              </label>
              <div className="flex gap-2">
                <input
                  type="number"
                  min="0"
                  step="0.5"
                  value={farmLandArea}
                  onChange={(e) => setFarmLandArea(e.target.value)}
                  placeholder="e.g. 12"
                  className="flex-1 min-h-[44px] rounded-2xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] px-3.5 text-sm font-tabular font-bold text-[var(--ink)] outline-none focus:ring-2 focus:ring-[var(--brand)]"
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
                      {unit}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-bold text-[var(--ink-muted)] mb-1">
              UPI ID {isNonRetail ? '(for payment QR)' : ''}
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
                  Business Type
                </label>
                <input
                  type="text"
                  value={businessType}
                  onChange={(e) => setBusinessType(e.target.value)}
                  placeholder="Retailer / Wholesaler"
                  className="w-full min-h-[44px] rounded-2xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] px-3.5 text-sm text-[var(--ink)] outline-none focus:ring-2 focus:ring-[var(--brand)]"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[var(--ink-muted)] mb-1">Category</label>
                <input
                  type="text"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  placeholder="Grocery / Medical / Hardware"
                  className="w-full min-h-[44px] rounded-2xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] px-3.5 text-sm text-[var(--ink)] outline-none focus:ring-2 focus:ring-[var(--brand)]"
                />
              </div>
            </>
          )}
        </div>

        <div>
          <label className="block text-xs font-bold text-[var(--ink-muted)] mb-1">
            {isPersonal
              ? 'Address / City (Optional)'
              : isAgriculture
                ? 'Village / City'
                : 'Shop Address'}
          </label>
          <input
            type="text"
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            placeholder={
              isPersonal
                ? 'City or home area'
                : isAgriculture
                  ? 'Village, Tehsil or City'
                  : 'Main Market Road'
            }
            className="w-full min-h-[44px] rounded-2xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] px-3.5 text-sm text-[var(--ink)] outline-none focus:ring-2 focus:ring-[var(--brand)]"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          {!isNonRetail && (
            <div>
              <label className="block text-xs font-bold text-[var(--ink-muted)] mb-1">Email</label>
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
                ? 'About / Note (Optional)'
                : isAgriculture
                  ? 'About Farm (Optional)'
                  : 'About Shop'}
            </label>
            <input
              type="text"
              value={about}
              onChange={(e) => setAbout(e.target.value)}
              placeholder={
                isPersonal
                  ? 'Short bio or payment note'
                  : isAgriculture
                    ? 'Main crops or farm note'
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
            ? 'Saving Profile...'
            : savedToast
              ? 'Saved ✓'
              : isPersonal
                ? 'Save Profile'
                : isAgriculture
                  ? 'Save Farm Profile'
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
                {isNonRetail
                  ? `Delete Workspace (${cardDisplayName})`
                  : `Delete This Business (${business.name})`}
              </button>
            ) : (
              <div className="rounded-2xl bg-[var(--credit-tint)] p-3.5 space-y-2.5">
                <p className="text-xs font-bold text-[var(--credit-red)] text-center">
                  {isNonRetail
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
                          err instanceof Error ? err.message : 'Could not delete workspace.'
                        );
                        setDeletingBiz(false);
                      }
                    }}
                    className="min-h-[44px] rounded-xl bg-[var(--credit-red)] text-white text-xs font-bold shadow-sm"
                  >
                    {deletingBiz ? 'Deleting...' : 'Yes, Delete'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteBiz(false)}
                    className="min-h-[44px] rounded-xl bg-[var(--surface)] text-xs font-bold text-[var(--ink)]"
                  >
                    Cancel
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
            ? 'Personal Payment Card'
            : isAgriculture
              ? 'Farmer Contact & UPI Card'
              : 'Digital Visiting Card'
        }
        subtitle={cardDisplayName}
        initialDetent="peek"
      >
        <div className="space-y-4 text-center">
          <div className="ios27-pass-indigo rounded-[24px] p-5 space-y-2 text-left">
            <p className="font-display text-xl font-extrabold">{cardDisplayName}</p>
            <p className="text-xs opacity-90">
              {isPersonal
                ? about || 'Personal Ledger'
                : isAgriculture
                  ? [farmAreaDisplay, about].filter(Boolean).join(' · ') || 'Agriculture & Farming'
                  : about || category}
            </p>
            {phone && <p className="text-xs font-tabular">Mobile: +91 {phone}</p>}
            {address && <p className="text-xs">{address}</p>}
          </div>
          {upiId && (
            <div className="mx-auto w-fit p-3.5 bg-white rounded-2xl shadow-md">
              <QRCodeSVG value={buildUpiUri(upiId, cardDisplayName)} size={140} />
            </div>
          )}
          <a
            href={`https://wa.me/?text=${encodeURIComponent(
              isPersonal || isAgriculture
                ? `${cardDisplayName}${farmAreaDisplay ? ` (${farmAreaDisplay})` : ''}${
                    phone ? ` · Mobile +91 ${phone}` : ''
                  }${address ? ` · ${address}` : ''}${upiId ? ` · Pay via UPI: ${upiId}` : ''}`
                : `Visit ${cardDisplayName}${phone ? ` · Call +91 ${phone}` : ''}${
                    address ? ` · ${address}` : ''
                  }${upiId ? ` · Pay UPI: ${upiId}` : ''}`
            )}`}
            target="_blank"
            rel="noopener noreferrer"
            className="w-full min-h-[48px] rounded-2xl bg-[var(--brand)] hover:bg-[var(--brand-hover)] active:scale-95 text-[var(--brand-fg)] font-bold flex items-center justify-center gap-2 tactile-key-primary transition"
          >
            <Share2 className="w-4 h-4" />
            <span>Share on WhatsApp</span>
          </a>
        </div>
      </DetentSheetOverlay>
    </div>
  );
};

interface AccountSummaryViewProps {
  accounts: LedgerAccount[];
  transactions: LedgerTransaction[];
  showBackButton?: boolean;
  isPersonal?: boolean;
  isAgriculture?: boolean;
  onBack: () => void;
  onExportJson: () => void;
  onExportCsv: () => void;
}

export const AccountSummaryView: React.FC<AccountSummaryViewProps> = ({
  accounts,
  transactions,
  showBackButton = true,
  isPersonal = false,
  isAgriculture = false,
  onBack,
  onExportJson,
  onExportCsv,
}) => {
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
      <div className="flex items-center gap-2.5">
        {showBackButton && (
          <button
            type="button"
            onClick={onBack}
            aria-label="Back to Ledger"
            className="w-11 h-11 rounded-full liquid-glass flex items-center justify-center text-[var(--ink)] active:scale-95 transition shrink-0"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
        )}
        <div>
          <h1 className="font-display text-2xl font-extrabold tracking-tight text-[var(--ink)]">
            Account Summary
          </h1>
          <p className="text-xs font-medium text-[var(--ink-muted)]">
            Receivables, payables, and quick backup export
          </p>
        </div>
      </div>

      <div className="ios27-inset-group rounded-[22px] p-5 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-base font-extrabold text-[var(--ink)]">
            {isPersonalMode
              ? 'People (Receivable)'
              : isAgriculture
                ? 'Crop Buyers (Receivable)'
                : 'Customer Accounts'}
          </h2>
          <span className="text-xs font-semibold text-[var(--ink-muted)] font-tabular">
            {customers.length} {isPersonalMode ? 'people' : isAgriculture ? 'buyers' : 'customers'}
          </span>
        </div>
        <div className="grid grid-cols-2 gap-3 font-tabular">
          <div className="rounded-2xl bg-[var(--debit-tint)] p-4 truncate">
            <p className="text-xs font-bold text-[var(--debit-green)]">
              {isPersonalMode || isAgriculture ? 'You Will Get' : 'Receivable'}
            </p>
            <p className="text-base sm:text-xl font-extrabold text-[var(--debit-green)] mt-0.5 truncate whitespace-nowrap">
              {custDue >= 10000000 ? formatINRCompact(custDue) : formatINR(custDue)}
            </p>
          </div>
          <div className="rounded-2xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] p-4 truncate">
            <p className="text-xs font-bold text-[var(--ink-muted)]">
              {isPersonalMode || isAgriculture ? 'Advance Paid' : 'Advance'}
            </p>
            <p className="text-base sm:text-xl font-extrabold text-[var(--ink)] mt-0.5 truncate whitespace-nowrap">
              {custAdv >= 10000000 ? formatINRCompact(custAdv) : formatINR(custAdv)}
            </p>
          </div>
        </div>
      </div>

      <div className="ios27-inset-group rounded-[22px] p-5 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-base font-extrabold text-[var(--ink)]">
            {isPersonalMode
              ? 'People (Payable)'
              : isAgriculture
                ? 'Dealers & Suppliers (Payable)'
                : 'Supplier Accounts'}
          </h2>
          <span className="text-xs font-semibold text-[var(--ink-muted)] font-tabular">
            {suppliers.length} {isPersonalMode ? 'people' : isAgriculture ? 'dealers' : 'suppliers'}
          </span>
        </div>
        <p className="text-base sm:text-2xl font-extrabold font-tabular text-[var(--credit-red)] truncate whitespace-nowrap">
          {suppDue >= 10000000 ? formatINRCompact(suppDue) : formatINR(suppDue)}
        </p>
        <p className="text-xs text-[var(--ink-muted)] font-tabular">
          Total recorded entries: {transactions.length}
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <button
          type="button"
          onClick={onExportJson}
          className="min-h-[48px] rounded-full bg-[var(--brand)] text-[var(--brand-fg)] font-semibold text-sm flex items-center justify-center gap-2 tactile-key-primary active:scale-95 transition"
        >
          <Download className="w-4 h-4" />
          <span>Download JSON Backup</span>
        </button>
        <button
          type="button"
          onClick={onExportCsv}
          className="min-h-[48px] rounded-full liquid-glass font-semibold text-sm text-[var(--ink)] flex items-center justify-center gap-2 active:scale-95 transition"
        >
          <FileSpreadsheet className="w-4 h-4 text-[var(--ink)]" />
          <span>Export CSV Statement</span>
        </button>
      </div>
    </div>
  );
};

export const MultiDeviceView: React.FC<{
  verifiedPhone: string;
  mobileNumber: string;
  isGuestMode?: boolean;
  onOpenCloudSync?: () => void;
  onBack: () => void;
}> = ({ verifiedPhone, mobileNumber, isGuestMode = false, onOpenCloudSync, onBack }) => {
  const maskedPhone = maskContactIdentifier(mobileNumber);
  const maskedIdentity = maskContactIdentifier(verifiedPhone);
  return (
    <div className="max-w-xl mx-auto space-y-5 pb-8">
      <div className="flex items-center gap-2.5">
        <button
          type="button"
          onClick={onBack}
          aria-label="Back to Settings"
          className="w-11 h-11 rounded-full liquid-glass flex items-center justify-center text-[var(--ink)] active:scale-95 transition shrink-0"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <div>
          <h1 className="font-display text-2xl font-extrabold tracking-tight text-[var(--ink)]">
            Cloud Backup &amp; Sync
          </h1>
          <p className="text-xs font-medium text-[var(--ink-muted)]">
            Encrypted device storage and sync status
          </p>
        </div>
      </div>

      <div className="ios27-inset-group rounded-[22px] p-6 space-y-4">
        <div className="w-12 h-12 rounded-full bg-[var(--surface-subtle)] border border-[var(--glass-border)] text-[var(--ink)] flex items-center justify-center">
          <Laptop className="w-6 h-6" />
        </div>
        <h2 className="font-display text-xl font-extrabold text-[var(--ink)]">
          {isGuestMode
            ? 'Encrypted Local Storage Active'
            : 'Encrypted Cloud Sync Active'}
        </h2>
        <p className="text-sm text-[var(--ink-muted)] leading-relaxed">
          {isGuestMode
            ? 'All ledger entries, cashbook, bills, and stock are encrypted with AES-256 on this device. Connect free Cloud Backup anytime to sync across devices.'
            : 'Every customer entry, voice transaction, receipt scan, cashbook entry, GST bill, and stock change is encrypted before syncing.'}
        </p>

        <div className="rounded-2xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] p-4 space-y-2 text-sm">
          <div className="flex justify-between">
            <span className="text-[var(--ink-muted)]">Mode</span>
            <span className="font-bold text-[var(--ink)]">
              {isGuestMode ? 'Offline Device Vault' : maskedIdentity || 'Signed In'}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-[var(--ink-muted)]">Shop Mobile</span>
            <span className="font-bold font-tabular text-[var(--ink)]">
              {maskedPhone || (isGuestMode ? 'Not connected' : maskedIdentity || 'Not set')}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-[var(--ink-muted)]">Encryption</span>
            <span
              className={`font-bold ${
                isGuestMode ? 'text-[var(--ink)]' : 'text-[var(--debit-green)]'
              }`}
            >
              {isGuestMode ? 'AES-256 On-Device' : 'AES-256 Real-Time Sync'}
            </span>
          </div>
        </div>

        {isGuestMode && onOpenCloudSync ? (
          <button
            type="button"
            onClick={onOpenCloudSync}
            className="w-full min-h-[48px] rounded-full bg-[var(--brand)] text-[var(--brand-fg)] font-semibold text-sm flex items-center justify-center gap-2 tactile-key-primary active:scale-95 transition"
          >
            <CloudUpload className="w-4 h-4" />
            <span>Connect Free Cloud Backup</span>
          </button>
        ) : (
          <p className="text-xs text-[var(--ink-muted)]">
            Sign in with this same account on another phone or desktop to access your encrypted
            ledger.
          </p>
        )}
      </div>
    </div>
  );
};

interface NotificationsDrawerProps {
  open: boolean;
  items: AppNotificationItem[];
  onClose: () => void;
  onToggleRead: (id: string) => void;
  onToggleFav: (id: string) => void;
  onTriggerAction: (target: AppNotificationItem['targetAction']) => void;
}

export const NotificationsDrawer: React.FC<NotificationsDrawerProps> = ({
  open,
  items,
  onClose,
  onToggleRead,
  onToggleFav,
  onTriggerAction,
}) => {
  const prefersReducedMotion = useReducedMotion();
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
      title="Notifications"
      subtitle={`${items.filter((i) => !i.read).length} unread alerts`}
      initialDetent="full"
    >
      <div className="space-y-4">
        <div className="relative grid grid-cols-3 rounded-2xl liquid-glass p-1">
          {(
            [
              { id: 'all', label: 'All' },
              { id: 'unread', label: 'Unread' },
              { id: 'fav', label: 'Starred' },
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
                No notifications in this tab.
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
                        Mark Read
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

export const HelpSupportView: React.FC<{ onBack: () => void }> = ({ onBack }) => (
  <div className="max-w-2xl mx-auto space-y-4 pb-8">
    <div className="flex items-center gap-2.5">
      <button
        type="button"
        onClick={onBack}
        aria-label="Back to Settings"
        className="w-11 h-11 rounded-full liquid-glass flex items-center justify-center text-[var(--ink)] active:scale-95 transition shrink-0"
      >
        <ArrowLeft className="w-5 h-5" />
      </button>
      <div>
        <h1 className="font-display text-2xl font-extrabold tracking-tight text-[var(--ink)]">
          Help &amp; Voice Examples
        </h1>
        <p className="text-xs font-medium text-[var(--ink-muted)]">
          Quick guide for voice entries and billing
        </p>
      </div>
    </div>

    <div className="space-y-3">
      <div className="ios27-inset-group rounded-[22px] p-5 space-y-3">
        <div className="flex items-center gap-2.5 text-[var(--ink)] font-extrabold text-sm">
          <span className="w-9 h-9 rounded-full bg-[var(--surface-subtle)] border border-[var(--glass-border)] text-[var(--ink)] flex items-center justify-center shrink-0">
            <BookOpen className="w-4 h-4" />
          </span>
          <span>Voice Entry Examples</span>
        </div>
        <ul className="text-sm text-[var(--ink-muted)] space-y-2 list-disc list-inside leading-relaxed">
          <li>&quot;Sharma 2000 credit&quot; → Records ₹2,000 Credit Given to Sharma</li>
          <li>&quot;Received 500 from Mohan&quot; → Records ₹500 Payment Received from Mohan</li>
          <li>
            &quot;Verma bill 2kg sugar 90 and 1kg flour 45&quot; → Opens itemized Voice Bill draft
          </li>
          <li>Hands-Free Counter Mode → Auto-saves and stays listening during shop rush</li>
        </ul>
      </div>

      <div className="ios27-inset-group rounded-[22px] p-5 space-y-3">
        <div className="flex items-center gap-2.5 text-[var(--ink)] font-extrabold text-sm">
          <span className="w-9 h-9 rounded-full bg-[var(--surface-subtle)] border border-[var(--glass-border)] text-[var(--ink)] flex items-center justify-center shrink-0">
            <ShieldCheck className="w-4 h-4" />
          </span>
          <span>Private &amp; Encrypted Suite</span>
        </div>
        <p className="text-sm text-[var(--ink-muted)] leading-relaxed">
          Ucred combines Receipt Scanning, Daily Cashbook, Staff Activity Logs, Multi-Workspace
          Ledgers, GST Bills, and 1-Tap WhatsApp UPI reminders inside your encrypted vault.
        </p>
      </div>
    </div>
  </div>
);

export const PinLockOverlay: React.FC<{
  expectedPin: string;
  uid: string;
  hasPasskey?: boolean;
  onVerifyPasskey?: () => Promise<boolean>;
  onUnlock: () => void;
  onForgotPin: () => Promise<void>;
}> = ({ expectedPin, uid, hasPasskey = false, onVerifyPasskey, onUnlock, onForgotPin }) => {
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
          setError(`Too many attempts. Locked for ${res.cooldownSeconds}s.`);
        } else {
          setError(
            res.remainingBeforeLock > 0
              ? `Incorrect PIN (${res.remainingBeforeLock} tries left).`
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
        transition={{ duration: 0.3, ease: APPLE_EASE }}
        className="w-full max-w-xs rounded-[28px] liquid-glass-elevated p-6 text-center space-y-5"
      >
        <div className="mx-auto w-14 h-14 rounded-2xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] text-[var(--ink)] flex items-center justify-center">
          <Lock className="w-7 h-7" />
        </div>
        <div>
          <h1 className="font-display text-xl font-extrabold text-[var(--ink)]">
            Enter 4-Digit App PIN
          </h1>
          <p className="text-xs text-[var(--ink-muted)] mt-1">
            {scrambleEnabled ? 'Ucred Security Lock · Anti-Peep Keypad' : 'Ucred Security Lock'}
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
            {cooldownSec > 0 ? `Try again in ${cooldownSec}s` : error}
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
                  setError('Biometric verification did not complete.');
                } else {
                  resetPinGuard();
                  haptics.success();
                }
              } catch (err) {
                setError(
                  err instanceof Error ? err.message : 'Biometric unlock was cancelled.'
                );
              } finally {
                setPasskeyBusy(false);
              }
            }}
            className="w-full min-h-[46px] rounded-2xl bg-[var(--brand-tint)] text-[var(--brand-accent)] text-xs font-extrabold inline-flex items-center justify-center gap-2 disabled:opacity-50 active:scale-95 transition"
          >
            <Fingerprint className="w-4 h-4" />
            <span>{passkeyBusy ? 'Verifying Biometrics...' : 'Unlock with Passkey'}</span>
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
              setError(err instanceof Error ? err.message : 'Verification failed.');
            } finally {
              setResetBusy(false);
            }
          }}
          className="min-h-[44px] px-2 text-xs font-bold text-[var(--brand-accent)] hover:underline disabled:opacity-50"
        >
          {resetBusy ? 'Verifying session...' : 'Forgot PIN? Reset / Verify'}
        </button>
      </motion.div>
    </div>
  );
};

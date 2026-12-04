'use client';

import React, { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Check,
  ChevronDown,
  Mail,
  ShieldCheck,
  X,
} from 'lucide-react';
import { useBackStack } from '@/hooks/useBackStack';
import type { LanguageCode } from '@/lib/types';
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
import { APPLE_EASE } from '../motion/SpatialMotionEngine';

export interface CloudSyncModalProps {
  open: boolean;
  onClose: () => void;
  language?: LanguageCode;
  authBusy: boolean;
  authError: string;
  syncSuccessMsg: string;
  hasGuestRecords: boolean;
  activeAccountsCount: number;
  activeTransactionsCount: number;
  activeBillsCount: number;
  syncEmailInput: string;
  onChangeSyncEmailInput: (val: string) => void;
  emailLinkSentTo: string;
  onGoogleSignIn: () => void;
  onSendEmailLink: (email: string) => void;
  emailConfirmPrompt: boolean;
  onCloseEmailConfirm: () => void;
  emailConfirmInput: string;
  onChangeEmailConfirmInput: (val: string) => void;
  onConfirmCrossBrowserEmailLink: () => void;
  onOpenLegal?: (tab?: 'terms' | 'privacy') => void;
}

function persistLegalConsentSilent() {
  if (typeof window === 'undefined') return;
  try {
    if (!localStorage.getItem('ucred_legal_consent_v1')) {
      localStorage.setItem(
        'ucred_legal_consent_v1',
        JSON.stringify({
          acceptedAt: new Date().toISOString(),
          version: '1.0',
          locale: 'en_IN',
        })
      );
      window.dispatchEvent(new Event('ucred:consent_changed'));
    }
  } catch {
    // Ignore storage write errors
  }
}

export const CloudSyncModal: React.FC<CloudSyncModalProps> = ({
  open,
  onClose,
  language = 'en',
  authBusy,
  authError,
  syncSuccessMsg,
  hasGuestRecords,
  activeAccountsCount,
  activeTransactionsCount,
  activeBillsCount,
  syncEmailInput,
  onChangeSyncEmailInput,
  emailLinkSentTo,
  onGoogleSignIn,
  onSendEmailLink,
  emailConfirmPrompt,
  onCloseEmailConfirm,
  emailConfirmInput,
  onChangeEmailConfirmInput,
  onConfirmCrossBrowserEmailLink,
  onOpenLegal,
}) => {
  useBackStack(open && !authBusy, onClose);
  useBackStack(emailConfirmPrompt && !authBusy, onCloseEmailConfirm);
  useModalDepthRegistration(open || emailConfirmPrompt);

  const [emailExpanded, setEmailExpanded] = useState(false);
  const isHi = language === 'hi';
  const showEmailBox = emailExpanded || Boolean(emailLinkSentTo) || Boolean(authError);

  return (
    <>
      <AnimatePresence>
        {open && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0, transition: { duration: 0.18, ease: APPLE_EASE } }}
              onClick={() => {
                if (!authBusy) onClose();
              }}
              className="fixed inset-0 z-40 ios-glass-scrim select-none"
            />
            <div
              role="dialog"
              aria-modal="true"
              aria-label={isHi ? 'Gmail बैकअप लॉगिन' : 'Gmail Backup Sign-In'}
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
                  if (
                    shouldDismissSheetDrag({ offsetY: info.offset.y, velocityY: info.velocity.y }) &&
                    !authBusy
                  ) {
                    haptics.swipe();
                    onClose();
                  }
                }}
                onClick={(e) => e.stopPropagation()}
                className="pointer-events-auto w-full max-w-[460px] rounded-t-[32px] ios-glass-sheet p-6 space-y-4 pb-safe max-h-[92dvh] overflow-y-auto ios-bounce-scroll no-scrollbar"
              >
                <div className="w-10 h-1.5 rounded-full bg-[var(--ink-muted)]/35 mx-auto" />
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span
                    style={{ background: 'var(--munim-gradient)' }}
                    className="w-11 h-11 rounded-2xl text-white flex items-center justify-center shadow-inner shrink-0"
                  >
                    <ShieldCheck className="w-5 h-5" />
                  </span>
                  <div>
                    <h3 className="font-display text-lg font-extrabold text-[var(--ink)]">
                      {isHi ? 'Gmail बैकअप' : 'Gmail Backup'}
                    </h3>
                    <p className="text-xs text-[var(--ink-muted)] font-semibold">
                      {isHi
                        ? 'अपना सारा हिसाब अपने Gmail में सुरक्षित रखें'
                        : 'Save a private backup in your Gmail'}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={authBusy}
                  onPointerDown={(e) => {
                    if (!authBusy) haptics.pointerTap(e);
                  }}
                  onClick={(e) => {
                    haptics.clickFallbackTap(e.detail);
                    onClose();
                  }}
                  aria-label={isHi ? 'बंद करें' : 'Close sign-in sheet'}
                  className="min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center text-[var(--ink-muted)] hover:bg-[var(--surface-subtle)] active:scale-95 transition"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {hasGuestRecords && !syncSuccessMsg && (
                <div className="rounded-2xl bg-[var(--brand-tint)] px-3.5 py-2.5 text-xs font-bold text-[var(--brand-accent)] flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 shrink-0" />
                  <span>
                    {isHi
                      ? `${activeAccountsCount} पार्टियां · ${activeTransactionsCount} एंट्री बैकअप के लिए तैयार`
                      : `${activeAccountsCount} parties, ${activeTransactionsCount} entries${
                          activeBillsCount > 0 ? ` & ${activeBillsCount} bills` : ''
                        } ready to back up.`}
                  </span>
                </div>
              )}

              {syncSuccessMsg ? (
                <div className="rounded-2xl ios-liquid-glass-tinted-jama p-4 text-center space-y-2">
                  <Check className="w-7 h-7 mx-auto text-[var(--debit-green)]" strokeWidth={1.6} />
                  <p className="text-sm font-extrabold text-[var(--debit-green)]">
                    {syncSuccessMsg}
                  </p>
                </div>
              ) : (
                <div className="space-y-3.5">
                  {/* Instant 1-Tap Google Sign In */}
                  <button
                    type="button"
                    disabled={authBusy}
                    onPointerDown={(e) => {
                      if (!authBusy) haptics.pointerTap(e);
                    }}
                    onClick={(e) => {
                      haptics.clickFallbackTap(e.detail);
                      persistLegalConsentSilent();
                      onGoogleSignIn();
                    }}
                    className="tactile-key-primary w-full min-h-[54px] px-4 rounded-2xl bg-[var(--brand)] hover:bg-[var(--brand-hover)] text-[var(--brand-fg)] font-display font-extrabold text-sm flex items-center justify-center gap-3 disabled:opacity-60 active:scale-[0.965] transition shadow-md"
                  >
                    <span className="w-5 h-5 rounded-full bg-white text-[#111111] font-black text-xs flex items-center justify-center shadow-xs">
                      G
                    </span>
                    <span>
                      {authBusy
                        ? isHi
                          ? 'Gmail जुड़ रहा है...'
                          : 'Connecting Gmail...'
                        : isHi
                          ? 'Google से जुड़ें'
                          : 'Continue with Google'}
                    </span>
                  </button>

                  {authError && (
                    <p
                      role="alert"
                      className="rounded-2xl ios-liquid-glass-tinted-udhar px-3.5 py-2.5 text-xs font-bold text-[var(--credit-red)] leading-relaxed"
                    >
                      {authError}
                    </p>
                  )}

                  {/* Collapsible Email Link Fallback */}
                  {!showEmailBox ? (
                    <button
                      type="button"
                      disabled={authBusy}
                      onClick={() => {
                        haptics.tap();
                        setEmailExpanded(true);
                      }}
                      className="w-full min-h-[42px] px-3 rounded-xl text-xs font-bold text-[var(--ink-muted)] hover:text-[var(--ink)] flex items-center justify-center gap-1.5 transition"
                    >
                      <Mail className="w-3.5 h-3.5" />
                      <span>{isHi ? 'या Email लिंक से जुड़ें' : 'Or sign in with Email Link'}</span>
                      <ChevronDown className="w-3.5 h-3.5" />
                    </button>
                  ) : (
                    <div className="rounded-2xl bg-[var(--app-bg)] p-3.5 space-y-2.5 border border-[var(--glass-border)]">
                      <div className="flex items-center gap-2">
                        <Mail className="w-4 h-4 text-[var(--brand-accent)] shrink-0" />
                        <span className="text-xs font-extrabold text-[var(--ink)]">
                          {isHi ? 'Email लिंक से जुड़ें' : 'Sign in with Email Link'}
                        </span>
                      </div>

                      {emailLinkSentTo ? (
                        <p className="rounded-xl bg-[var(--debit-tint)] p-3 text-xs font-bold text-[var(--debit-green)] leading-relaxed">
                          {isHi ? 'लिंक भेजा गया: ' : 'Link sent to '}
                          <span className="underline">{emailLinkSentTo}</span>
                        </p>
                      ) : (
                        <div className="flex gap-2 min-w-0">
                          <input
                            type="email"
                            value={syncEmailInput}
                            onChange={(e) => onChangeSyncEmailInput(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' && !authBusy) {
                                persistLegalConsentSilent();
                                onSendEmailLink(syncEmailInput);
                              }
                            }}
                            placeholder="your-email@gmail.com"
                            className="flex-1 min-w-0 min-h-[46px] rounded-xl bg-[var(--surface)] px-3.5 text-sm font-semibold text-[var(--ink)] outline-none ring-1 ring-[var(--glass-border)] focus:ring-2 focus:ring-[var(--brand)]"
                          />
                          <button
                            type="button"
                            disabled={authBusy}
                            onClick={() => {
                              haptics.tap();
                              persistLegalConsentSilent();
                              onSendEmailLink(syncEmailInput);
                            }}
                            className="min-h-[46px] px-4 rounded-xl bg-[var(--surface)] border border-[var(--glass-border)] text-xs font-extrabold text-[var(--ink)] hover:bg-[var(--brand-tint)] shrink-0 disabled:opacity-60 active:scale-95 transition"
                          >
                            {isHi ? 'भेजें' : 'Send'}
                          </button>
                        </div>
                      )}
                    </div>
                  )}

                  <p className="text-[11px] text-center text-[var(--ink-muted)] leading-snug pt-0.5">
                    {isHi ? 'आगे बढ़कर आप ' : 'By continuing, you agree to '}
                    <button
                      type="button"
                      onClick={() => onOpenLegal?.('terms')}
                      className="font-bold underline text-[var(--ink)] hover:opacity-80"
                    >
                      {isHi ? 'शर्तें' : 'Terms'}
                    </button>
                    {isHi ? ' व ' : ' & '}
                    <button
                      type="button"
                      onClick={() => onOpenLegal?.('privacy')}
                      className="font-bold underline text-[var(--ink)] hover:opacity-80"
                    >
                      {isHi ? 'गोपनीयता नीति' : 'Privacy Policy'}
                    </button>
                    {isHi ? ' से सहमत हैं।' : '.'}
                  </p>
                </div>
              )}
              </motion.div>
            </div>
          </>
        )}
      </AnimatePresence>

      {emailConfirmPrompt && (
        <>
          <div className="fixed inset-0 z-40 ios-glass-scrim" />
          <div
            role="dialog"
            aria-modal="true"
            aria-label={isHi ? 'Email पुष्टि' : 'Confirm Email Address'}
            className="fixed inset-0 z-50 pointer-events-none flex items-center justify-center p-4"
          >
            <div className="pointer-events-auto w-full max-w-sm rounded-[32px] ios-glass-sheet p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-extrabold text-[var(--ink)]">
                {isHi ? 'Email कन्फर्म करें' : 'Confirm Your Email'}
              </h3>
              <button
                type="button"
                onClick={onCloseEmailConfirm}
                aria-label={isHi ? 'बंद करें' : 'Cancel email confirmation'}
                className="min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center text-[var(--ink-muted)]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-xs text-[var(--ink-muted)] leading-relaxed">
              {isHi
                ? 'लॉगिन पूरा करने के लिए वही Email पता दर्ज करें।'
                : 'Enter the email address you used to request your sign-in link.'}
            </p>
            <input
              type="email"
              value={emailConfirmInput}
              onChange={(e) => onChangeEmailConfirmInput(e.target.value)}
              placeholder="your-email@gmail.com"
              className="w-full min-h-[46px] rounded-xl bg-[var(--app-bg)] px-3.5 text-sm font-semibold outline-none focus:ring-2 focus:ring-[var(--brand)]"
            />
            {authError && <p className="text-xs font-bold text-[var(--credit-red)]">{authError}</p>}
            <button
              type="button"
              disabled={authBusy}
              onClick={onConfirmCrossBrowserEmailLink}
              className="w-full min-h-[46px] rounded-xl bg-[var(--brand)] text-[var(--brand-fg)] text-sm font-extrabold disabled:opacity-60"
            >
              {authBusy ? (isHi ? 'जांच...' : 'Verifying...') : isHi ? 'जुड़ें' : 'Complete Sign-In'}
            </button>
            </div>
          </div>
        </>
      )}
    </>
  );
};

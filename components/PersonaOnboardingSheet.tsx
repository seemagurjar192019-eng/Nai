'use client';

import React, { useMemo, useState } from 'react';
import Image from 'next/image';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Lock,
  Mail,
  Mic,
  Package,
  Receipt,
  Sprout,
  ShieldCheck,
  Store,
  User,
} from 'lucide-react';
import { haptics } from '@/utils/haptics';
import { UCRED_LOGO_PATH, maskContactIdentifier } from '@/lib/i18n';
import type { LanguageCode } from '@/lib/types';
import {
  ACTIVE_PERSONA_IDS,
  PERSONA_OPTIONS,
  isPersonaComingSoon,
  type PersonaCategoryId,
  type PersonaPrefs,
} from '@/lib/persona';
import { APPLE_EASE, SNAPPY_SPRING } from './motion/SpatialMotionEngine';
import { TermsAndPrivacyModal } from './TermsAndPrivacyModal';

interface PersonaOnboardingSheetProps {
  initialPrefs: PersonaPrefs;
  initialStep?: 1 | 2 | 3;
  language?: LanguageCode;
  onChangeLanguage?: (lang: LanguageCode) => void;
  isSignedIn?: boolean;
  verifiedIdentity?: string;
  authBusy?: boolean;
  authError?: string;
  emailLinkSentTo?: string;
  onGoogleSignIn?: () => Promise<void>;
  onSendEmailLink?: (email: string) => Promise<void>;
  onComplete: (prefs: PersonaPrefs) => void;
}

const PERSONA_ICONS: Record<PersonaCategoryId, React.ComponentType<{ className?: string }>> = {
  personal: User,
  kirana: Store,
  mandi: Sprout,
  wholesale: Package,
};

const WORKSPACE_COPY: Record<
  'en' | 'hi',
  Record<PersonaCategoryId, { title: string; subtitle: string }>
> = {
  en: {
    personal: {
      title: 'Personal',
      subtitle: 'Friends, rent, and daily expenses',
    },
    kirana: {
      title: 'Store',
      subtitle: 'Customer credit, bills, and cashbook',
    },
    mandi: {
      title: 'Agriculture',
      subtitle: 'Crops, labour, and farm profit',
    },
    wholesale: {
      title: 'Wholesale',
      subtitle: 'Bulk invoices, stock, and collections',
    },
  },
  hi: {
    personal: {
      title: 'पर्सनल',
      subtitle: 'दोस्त, किराया और रोज का खर्च',
    },
    kirana: {
      title: 'दुकान',
      subtitle: 'ग्राहक उधार, बिल और गल्ला',
    },
    mandi: {
      title: 'खेती',
      subtitle: 'फसल, मजदूर और उपज हिसाब',
    },
    wholesale: {
      title: 'थोक',
      subtitle: 'थोक बिल, स्टॉक और वसूली',
    },
  },
};

const SPRING_TACTILE = SNAPPY_SPRING;
const STEP_EASE = APPLE_EASE;

/**
 * Crisp 3-Step English Onboarding:
 * 1. Welcome & Core Value (3 clean plain-English capabilities + Continue)
 * 2. Cloud Backup (Single clear primary flow + masked identity + Terms & Conditions agreement gate)
 * 3. Workspace Selection (Multi-select checkboxes + 1-tap Select All + clean "Open Ucred" CTA)
 */
export const PersonaOnboardingSheet: React.FC<PersonaOnboardingSheetProps> = ({
  initialPrefs,
  initialStep = 1,
  language = 'en',
  onChangeLanguage,
  isSignedIn = false,
  verifiedIdentity,
  authBusy = false,
  authError = '',
  emailLinkSentTo = '',
  onGoogleSignIn,
  onSendEmailLink,
  onComplete,
}) => {
  const prefersReducedMotion = useReducedMotion();
  const isHi = language === 'hi';
  const [step, setStep] = useState<1 | 2 | 3>(initialStep);
  const [direction, setDirection] = useState<1 | -1>(1);
  const [showEmailForm, setShowEmailForm] = useState(false);

  // Terms and Conditions agreement state (enforced across every entry/skip path)
  const [agreedToTerms, setAgreedToTerms] = useState<boolean>(() => {
    if (initialPrefs.onboarded || isSignedIn) return true;
    if (typeof window !== 'undefined') {
      try {
        return Boolean(localStorage.getItem('ucred_legal_consent_v1'));
      } catch {
        return false;
      }
    }
    return false;
  });
  const [openLegalModal, setOpenLegalModal] = useState(false);
  const [legalModalTab, setLegalModalTab] = useState<'terms' | 'privacy'>('terms');

  const persistLegalConsent = () => {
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
      // Ignore storage errors
    }
  };

  const goStep = (next: 1 | 2 | 3) => {
    setDirection(next >= step ? 1 : -1);
    setStep(next);
  };

  const [emailInput, setEmailInput] = useState('');
  const [localError, setLocalError] = useState('');
  const [selectedCategories, setSelectedCategories] = useState<PersonaCategoryId[]>(() => {
    const valid = (initialPrefs.categories || []).filter((id) => !isPersonaComingSoon(id));
    return valid.length > 0 ? valid : ['personal'];
  });

  const maskedIdentity = verifiedIdentity ? maskContactIdentifier(verifiedIdentity) : '';
  const allSelected = ACTIVE_PERSONA_IDS.every((id) => selectedCategories.includes(id));

  const toggleCategory = (id: PersonaCategoryId) => {
    if (isPersonaComingSoon(id)) return;
    haptics.tap();
    setSelectedCategories((prev) => {
      if (prev.includes(id)) {
        if (prev.length === 1) return prev;
        return prev.filter((item) => item !== id);
      }
      return [...prev, id];
    });
  };

  const handleToggleAll = () => {
    haptics.tap();
    if (allSelected) {
      const keep =
        selectedCategories.includes(initialPrefs.activeFocus) &&
        !isPersonaComingSoon(initialPrefs.activeFocus)
          ? initialPrefs.activeFocus
          : 'personal';
      setSelectedCategories([keep]);
    } else {
      setSelectedCategories([...ACTIVE_PERSONA_IDS]);
    }
  };

  const selectionSummary = useMemo(() => {
    const map = WORKSPACE_COPY[isHi ? 'hi' : 'en'];
    if (allSelected) {
      return isHi ? 'पर्सनल + खेती सक्रिय' : 'Personal + Agriculture enabled';
    }
    if (selectedCategories.length === 1) {
      return map[selectedCategories[0]].title;
    }
    return selectedCategories.map((id) => map[id].title).join(' + ');
  }, [allSelected, selectedCategories, isHi]);

  const finishOnboarding = () => {
    if (!agreedToTerms && !isSignedIn) {
      setLocalError(
        isHi
          ? 'आगे बढ़ने के लिए नियम और गोपनीयता नीति स्वीकार करें।'
          : 'Please agree to Terms of Service & Privacy Policy to continue.'
      );
      haptics.tap();
      if (step !== 2) goStep(2);
      return;
    }
    persistLegalConsent();
    haptics.success();
    const filtered = selectedCategories.filter((id) => !isPersonaComingSoon(id));
    const safeCats: PersonaCategoryId[] = filtered.length > 0 ? filtered : ['personal'];
    const focus = safeCats.includes(initialPrefs.activeFocus)
      ? initialPrefs.activeFocus
      : safeCats.includes('personal')
        ? 'personal'
        : safeCats[0];
    onComplete({
      onboarded: true,
      categories: safeCats,
      activeFocus: focus,
    });
  };

  const handleEmailSubmit = async () => {
    if (!agreedToTerms && !isSignedIn) {
      setLocalError('Please agree to Terms of Service & Privacy Policy to continue.');
      haptics.tap();
      return;
    }
    const clean = emailInput.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean)) {
      setLocalError('Please enter a valid email address.');
      return;
    }
    setLocalError('');
    await onSendEmailLink?.(clean);
  };

  const combinedError = localError || authError;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Welcome to Ucred"
      className="fixed inset-0 z-50 spatial-shell-bg overflow-y-auto no-scrollbar select-none"
    >
      <div className="min-h-full max-w-[440px] mx-auto w-full flex flex-col justify-between px-6 pt-[max(16px,var(--safe-top))] pb-[max(20px,var(--safe-bottom))]">
        {/* Top Bar: Back + Step Indicator + Skip */}
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            {step > 1 && (
              <button
                type="button"
                onClick={() => {
                  haptics.tap();
                  goStep(step === 3 ? 2 : 1);
                }}
                aria-label="Go back"
                className="w-11 h-11 rounded-full liquid-glass text-[var(--ink-muted)] hover:text-[var(--ink)] flex items-center justify-center active:scale-95 transition"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
            )}
            <div className="flex items-center gap-1.5" aria-label={`Step ${step} of 3`}>
              {([1, 2, 3] as const).map((s) => (
                <span
                  key={s}
                  className={`h-1.5 rounded-full transition-all duration-300 ${
                    step === s ? 'w-7 bg-[var(--brand)]' : 'w-2 bg-[var(--surface-border)]'
                  }`}
                />
              ))}
            </div>
          </div>

          <motion.button
            whileTap={prefersReducedMotion ? undefined : { scale: 0.95 }}
            transition={SPRING_TACTILE}
            type="button"
            onClick={() => {
              haptics.tap();
              if (!agreedToTerms && !isSignedIn) {
                setLocalError(
                  isHi
                    ? 'आगे बढ़ने के लिए नियम और गोपनीयता नीति स्वीकार करें।'
                    : 'Please agree to Terms of Service & Privacy Policy to continue.'
                );
                if (step !== 2) {
                  goStep(2);
                }
                return;
              }
              finishOnboarding();
            }}
            className={`min-h-[44px] px-4 rounded-full liquid-glass text-xs font-bold transition cursor-pointer ${
              step >= 2 && !agreedToTerms && !isSignedIn
                ? 'text-[var(--ink-muted)]/60'
                : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
            }`}
          >
            {isHi ? 'आगे बढ़ें' : step === 1 && !agreedToTerms && !isSignedIn ? 'Skip to Terms' : 'Skip'}
          </motion.button>
        </div>

        {/* Main Step Viewport */}
        <AnimatePresence mode="wait" custom={direction}>
          {step === 1 ? (
            <motion.div
              key="onboarding-step-1"
              initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, x: direction * 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, x: -direction * 20 }}
              transition={{ duration: 0.24, ease: STEP_EASE }}
              className="flex-1 flex flex-col items-center justify-center py-6 space-y-5 text-center"
            >
              {/* Clean 2-language selector */}
              {onChangeLanguage && (
                <div className="inline-flex items-center gap-1 rounded-full liquid-glass p-1">
                  {(
                    [
                      { id: 'en', label: 'English' },
                      { id: 'hi', label: 'हिंदी' },
                    ] as const
                  ).map((opt) => {
                    const active = language === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          haptics.tap();
                          onChangeLanguage(opt.id);
                        }}
                        className={`min-h-[34px] px-4 rounded-full text-xs font-extrabold transition ${
                          active
                            ? 'bg-[var(--brand)] text-[var(--brand-fg)] shadow-xs'
                            : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              )}

              <div className="w-20 h-20 rounded-[28px] liquid-glass-elevated flex items-center justify-center shadow-xl p-3.5 mx-auto">
                <Image
                  src={UCRED_LOGO_PATH}
                  alt="Ucred Logo"
                  width={64}
                  height={64}
                  className="w-14 h-14 object-contain rounded-2xl"
                  priority
                  referrerPolicy="no-referrer"
                />
              </div>

              <div className="space-y-2 max-w-[340px]">
                <h1 className="font-display text-[26px] sm:text-[30px] font-extrabold text-[var(--ink)] tracking-tight leading-tight">
                  {isHi ? 'Ucred में स्वागत है' : 'Welcome to Ucred'}
                </h1>
                <p className="text-xs sm:text-sm font-medium text-[var(--ink-muted)] leading-relaxed">
                  {isHi
                    ? 'बोलें, ब्याज जोड़ें और खेती का हिसाब अपने फोन पर रखें।'
                    : 'Voice Ledger, Interest Book & Farm Ledger built for fast daily records.'}
                </p>
              </div>

              <div className="w-full ios27-inset-group rounded-[26px] p-4 space-y-3 text-left">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-[var(--brand-tint)] text-[var(--brand-accent)] flex items-center justify-center shrink-0">
                    <Mic className="w-4 h-4 stroke-[2]" />
                  </div>
                  <div>
                    <p className="font-bold text-xs text-[var(--ink)]">
                      {isHi ? 'बोलकर एंट्री' : 'Voice Entry'}
                    </p>
                    <p className="text-[11px] text-[var(--ink-muted)] leading-snug">
                      {isHi
                        ? 'बोलें "राहुल 500 उधार" और तुरंत सेव करें।'
                        : 'Say "Rahul 500 udhaar" or "4 bags urea 1100 for Wheat" to record instantly.'}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-3 pt-2 border-t border-[var(--glass-border)]">
                  <div className="w-9 h-9 rounded-xl bg-[var(--brand-tint)] text-[var(--brand-accent)] flex items-center justify-center shrink-0">
                    <Receipt className="w-4 h-4 stroke-[2]" />
                  </div>
                  <div>
                    <p className="font-bold text-xs text-[var(--ink)]">
                      {isHi ? 'पर्ची स्कैनर' : 'Receipt Scanner'}
                    </p>
                    <p className="text-[11px] text-[var(--ink-muted)] leading-snug">
                      {isHi
                        ? 'पर्ची की फोटो से तुरंत खाता अपडेट करें।'
                        : 'Snap handwritten slips to auto-extract items & post to Khata.'}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-3 pt-2 border-t border-[var(--glass-border)]">
                  <div className="w-9 h-9 rounded-xl bg-[var(--brand-tint)] text-[var(--brand-accent)] flex items-center justify-center shrink-0">
                    <Lock className="w-4 h-4 stroke-[2]" />
                  </div>
                  <div>
                    <p className="font-bold text-xs text-[var(--ink)]">
                      {isHi ? '100% फोन पर सुरक्षित' : '100% Private & On-Device'}
                    </p>
                    <p className="text-[11px] text-[var(--ink-muted)] leading-snug">
                      {isHi
                        ? 'आपका सारा हिसाब सिर्फ आपके फोन में सुरक्षित रहता है।'
                        : 'Your ledger data stays locked privately on your phone.'}
                    </p>
                  </div>
                </div>
              </div>
            </motion.div>
          ) : step === 2 ? (
            <motion.div
              key="onboarding-step-2-signin"
              initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, x: direction * 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, x: -direction * 20 }}
              transition={{ duration: 0.24, ease: STEP_EASE }}
              className="flex-1 flex flex-col items-center justify-center py-6 space-y-5"
            >
              <div className="flex flex-col items-center text-center space-y-2.5 max-w-[330px]">
                <div className="w-14 h-14 rounded-2xl liquid-glass-elevated text-[var(--ink)] flex items-center justify-center">
                  <ShieldCheck className="w-7 h-7" />
                </div>
                <h2 className="font-display text-[24px] font-extrabold text-[var(--ink)] leading-tight text-balance">
                  {isSignedIn
                    ? isHi
                      ? 'Gmail बैकअप चालू है'
                      : 'Gmail Backup Active'
                    : isHi
                      ? 'Gmail बैकअप जोड़ें'
                      : 'Back up to your Gmail'}
                </h2>
                <p className="text-xs font-medium text-[var(--ink-muted)] leading-relaxed">
                  {isSignedIn
                    ? isHi
                      ? `${maskedIdentity || 'आपका खाता'} जुड़ा है। डेटा सिर्फ आपके फोन व बैकअप में सुरक्षित है।`
                      : `Connected as ${maskedIdentity || 'your Gmail'}. Your private backup stays under your account.`
                    : isHi
                      ? 'ऐप डिलीट होने पर डेटा वापस लाने के लिए Gmail जोड़ें, या बिना लॉगिन शुरू करें।'
                      : 'Keep a private backup in your own Gmail account, or start right away on this phone.'}
                </p>
              </div>

              <div className="w-full ios27-inset-group rounded-[26px] p-4 space-y-3 text-left">
                {isSignedIn ? (
                  <div className="min-h-[50px] px-4 rounded-2xl bg-[var(--debit-tint)] text-[var(--debit-green)] font-bold text-sm flex items-center justify-center gap-2">
                    <Check className="w-4 h-4 shrink-0" />
                    <span className="truncate">
                      {isHi ? 'जुड़ा हुआ' : 'Connected'}
                      {maskedIdentity ? ` · ${maskedIdentity}` : ''}
                    </span>
                  </div>
                ) : (
                  <>
                    {/* Mandatory Terms & Conditions Checkbox */}
                    <div className="rounded-2xl bg-[var(--app-bg)] p-3.5 border border-[var(--glass-border)] shadow-xs">
                      <label className="flex items-start gap-3 cursor-pointer">
                        <div className="pt-0.5 shrink-0">
                          <input
                            type="checkbox"
                            checked={agreedToTerms}
                            onChange={(e) => {
                              haptics.tap();
                              setAgreedToTerms(e.target.checked);
                              setLocalError('');
                            }}
                            className="sr-only"
                          />
                          <div
                            className={`w-5 h-5 rounded-md border flex items-center justify-center transition ${
                              agreedToTerms
                                ? 'bg-[var(--brand)] border-[var(--brand)] text-[var(--brand-fg)]'
                                : 'border-[var(--ink-muted)]/40 bg-[var(--surface-subtle)]'
                            }`}
                          >
                            {agreedToTerms && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                          </div>
                        </div>
                        <div className="text-xs text-[var(--ink)] leading-snug select-text">
                          {isHi ? 'मैं Ucred की ' : "I agree to Ucred\u2019s "}
                          <button
                            type="button"
                            onClick={(e) => {
                              e.preventDefault();
                              e.stopPropagation();
                              setLegalModalTab('terms');
                              setOpenLegalModal(true);
                            }}
                            className="font-bold underline text-[var(--brand-accent)] hover:opacity-80"
                          >
                            {isHi ? 'सेवा शर्तें' : 'Terms of Service'}
                          </button>{' '}
                          {isHi ? 'और ' : 'and '}
                          <button
                            type="button"
                            onClick={(e) => {
                              e.preventDefault();
                              e.stopPropagation();
                              setLegalModalTab('privacy');
                              setOpenLegalModal(true);
                            }}
                            className="font-bold underline text-[var(--brand-accent)] hover:opacity-80"
                          >
                            {isHi ? 'गोपनीयता नीति' : 'Privacy Policy'}
                          </button>
                          {isHi ? ' से सहमत हूं।' : '.'}
                        </div>
                      </label>
                    </div>

                    <motion.button
                      whileTap={prefersReducedMotion ? undefined : { scale: 0.98 }}
                      transition={SPRING_TACTILE}
                      type="button"
                      disabled={authBusy}
                      onClick={() => {
                        haptics.tap();
                        if (!agreedToTerms) {
                          setLocalError(
                            isHi
                              ? 'आगे बढ़ने के लिए नियम और गोपनीयता नीति स्वीकार करें।'
                              : 'Please agree to Terms of Service & Privacy Policy to continue.'
                          );
                          return;
                        }
                        setLocalError('');
                        void onGoogleSignIn?.();
                      }}
                      className="tactile-key-primary w-full min-h-[50px] px-4 rounded-2xl bg-[var(--brand)] hover:bg-[var(--brand-hover)] text-[var(--brand-fg)] font-display font-extrabold text-sm flex items-center justify-center gap-2.5 disabled:opacity-60 cursor-pointer shadow-md"
                    >
                      <span className="w-5 h-5 rounded-full bg-white text-[#111111] font-black text-xs flex items-center justify-center">
                        G
                      </span>
                      <span>
                        {authBusy
                          ? isHi
                            ? 'Gmail जुड़ रहा है...'
                            : 'Connecting...'
                          : isHi
                            ? 'Google से जुड़ें'
                            : 'Continue with Google'}
                      </span>
                    </motion.button>

                    {!showEmailForm ? (
                      <motion.button
                        whileTap={prefersReducedMotion ? undefined : { scale: 0.98 }}
                        transition={SPRING_TACTILE}
                        type="button"
                        disabled={authBusy}
                        onClick={() => {
                          haptics.tap();
                          if (!agreedToTerms) {
                            setLocalError(
                              isHi
                                ? 'आगे बढ़ने के लिए नियम और गोपनीयता नीति स्वीकार करें।'
                                : 'Please agree to Terms of Service & Privacy Policy to continue.'
                            );
                            return;
                          }
                          setLocalError('');
                          setShowEmailForm(true);
                        }}
                        className="w-full min-h-[46px] px-4 rounded-2xl bg-[var(--surface-subtle)] text-[var(--ink)] font-display font-bold text-sm flex items-center justify-center gap-2 cursor-pointer"
                      >
                        <Mail className="w-4 h-4 text-[var(--ink)] shrink-0" />
                        <span>{isHi ? 'Email लिंक से जुड़ें' : 'Sign in with Email Link'}</span>
                      </motion.button>
                    ) : (
                      <div className="rounded-2xl bg-[var(--app-bg)] p-3 space-y-2 border border-[var(--glass-border)]">
                        {emailLinkSentTo ? (
                          <div className="text-xs font-bold text-[var(--debit-green)] bg-[var(--debit-tint)] rounded-xl p-2.5 text-center">
                            {isHi ? 'लिंक भेजा गया: ' : 'Sign-in link sent to '}
                            <span className="underline">
                              {maskContactIdentifier(emailLinkSentTo)}
                            </span>
                          </div>
                        ) : (
                          <div className="flex gap-2">
                            <input
                              type="email"
                              value={emailInput}
                              onChange={(e) => setEmailInput(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter' && !authBusy) void handleEmailSubmit();
                              }}
                              placeholder="you@gmail.com"
                              className="flex-1 min-h-[44px] rounded-xl bg-[var(--surface)] px-3 text-sm font-semibold text-[var(--ink)] outline-none focus:ring-2 focus:ring-[var(--brand)]"
                            />
                            <button
                              type="button"
                              disabled={authBusy}
                              onClick={() => {
                                haptics.tap();
                                void handleEmailSubmit();
                              }}
                              className="min-h-[44px] px-4 rounded-xl bg-[var(--brand)] text-[var(--brand-fg)] text-xs font-extrabold disabled:opacity-60"
                            >
                              {authBusy ? '...' : isHi ? 'भेजें' : 'Send'}
                            </button>
                          </div>
                        )}
                      </div>
                    )}

                    {combinedError && (
                      <p
                        role="alert"
                        className="rounded-xl bg-[var(--credit-tint)] px-3 py-2 text-xs font-bold text-[var(--credit-red)] leading-relaxed"
                      >
                        {combinedError}
                      </p>
                    )}
                  </>
                )}
              </div>

              <div className="space-y-1 text-center">
                <p className="flex items-center justify-center gap-1.5 text-[11px] font-semibold text-[var(--ink-muted)]">
                  <ShieldCheck className="w-3.5 h-3.5 text-[var(--debit-green)] shrink-0" />
                  <span>
                    {isHi
                      ? 'सारा हिसाब सिर्फ आपके फोन और Gmail बैकअप में रहता है'
                      : 'Private backup stored in your own Gmail account'}
                  </span>
                </p>
              </div>
            </motion.div>
          ) : (
            <motion.div
              key="onboarding-step-3"
              initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, x: direction * 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, x: -direction * 20 }}
              transition={{ duration: 0.24, ease: STEP_EASE }}
              className="flex-1 flex flex-col justify-center py-5 space-y-4"
            >
              <div className="space-y-1.5 text-center">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--ink-muted)]">
                  {isHi ? 'खाता मोड' : 'Workspaces'}
                </p>
                <h2 className="font-display text-2xl font-extrabold text-[var(--ink)]">
                  {isHi ? 'अपना मोड चुनें' : 'Choose your workspaces'}
                </h2>
                <p className="text-xs font-medium text-[var(--ink-muted)]">
                  {isHi
                    ? 'पर्सनल डिफ़ॉल्ट है, चाहें तो खेती भी जोड़ सकते हैं।'
                    : 'Pick Personal or select both Personal & Agriculture.'}
                </p>
              </div>

              <div className="flex items-center justify-between px-1">
                <span className="text-xs font-semibold text-[var(--ink-muted)] font-tabular">
                  {isHi
                    ? `${selectedCategories.length}/${ACTIVE_PERSONA_IDS.length} चयनित`
                    : `${selectedCategories.length} of ${ACTIVE_PERSONA_IDS.length} active selected`}
                </span>
                <button
                  type="button"
                  onClick={handleToggleAll}
                  className="min-h-[36px] px-3 rounded-full bg-[var(--surface-subtle)] border border-[var(--glass-border)] text-xs font-semibold text-[var(--ink)] active:scale-95 transition"
                >
                  {isHi
                    ? allSelected
                      ? 'सिर्फ पर्सनल'
                      : 'दोनों चुनें'
                    : allSelected
                      ? 'Personal Only'
                      : 'Enable Both'}
                </button>
              </div>

              <div
                role="group"
                aria-label="Workspace selection"
                className="ios27-inset-group rounded-[26px] divide-y divide-[var(--surface-border)] overflow-hidden"
              >
                {PERSONA_OPTIONS.map((opt) => {
                  const Icon = PERSONA_ICONS[opt.id];
                  const comingSoon = isPersonaComingSoon(opt.id);
                  const isSelected = !comingSoon && selectedCategories.includes(opt.id);
                  const isPrimary = !comingSoon && opt.id === 'personal';
                  const copy = WORKSPACE_COPY[isHi ? 'hi' : 'en'][opt.id];
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      disabled={comingSoon}
                      aria-disabled={comingSoon}
                      role="checkbox"
                      aria-checked={isSelected}
                      aria-label={
                        comingSoon
                          ? `${copy.title}: ${isHi ? 'जल्द आ रहा है' : 'Coming Soon'}`
                          : `${copy.title}: ${copy.subtitle}`
                      }
                      onClick={() => {
                        if (comingSoon) return;
                        toggleCategory(opt.id);
                      }}
                      className={`w-full min-h-[66px] px-4 py-3.5 flex items-center justify-between gap-3 text-left transition-colors ${
                        comingSoon
                          ? 'opacity-60 cursor-not-allowed bg-transparent'
                          : isSelected
                            ? 'bg-[var(--surface-subtle)]/75 active:bg-[var(--surface-subtle)]'
                            : 'bg-transparent active:bg-[var(--surface-subtle)]'
                      }`}
                    >
                      <div className="flex items-center gap-3.5 min-w-0">
                        <span
                          className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 transition-colors border ${
                            comingSoon
                              ? 'bg-[var(--surface-subtle)] border-[var(--glass-border)] text-[var(--ink-muted)]'
                              : isSelected
                                ? 'bg-[var(--ink)] border-[var(--ink)] text-[var(--surface)]'
                                : 'bg-[var(--surface-subtle)] border-[var(--glass-border)] text-[var(--ink)]'
                          }`}
                        >
                          <Icon className="w-[18px] h-[18px]" />
                        </span>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <p className="font-display text-sm font-extrabold text-[var(--ink)] leading-snug truncate">
                              {copy.title}
                            </p>
                            {isPrimary && (
                              <span className="px-2 py-0.5 rounded-full bg-[var(--surface)] border border-[var(--glass-border)] text-[10px] font-semibold text-[var(--ink-muted)] shrink-0">
                                {isHi ? 'डिफ़ॉल्ट' : 'Default'}
                              </span>
                            )}
                            {!comingSoon && opt.id === 'mandi' && (
                              <span className="px-2 py-0.5 rounded-full bg-[var(--surface)] border border-[var(--glass-border)] text-[10px] font-semibold text-[var(--ink-muted)] shrink-0">
                                {isHi ? 'वैकल्पिक' : 'Optional'}
                              </span>
                            )}
                          </div>
                          <p className="text-xs font-medium text-[var(--ink-muted)] leading-snug mt-0.5 truncate">
                            {copy.subtitle}
                          </p>
                        </div>
                      </div>

                      {comingSoon ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[var(--surface-subtle)] border border-[var(--glass-border)] text-[10px] font-bold uppercase tracking-wider text-[var(--ink-muted)] shrink-0">
                          <Lock className="w-3 h-3" />
                          <span>{isHi ? 'जल्द आ रहा है' : 'Coming Soon'}</span>
                        </span>
                      ) : (
                        <motion.span
                          animate={
                            prefersReducedMotion ? undefined : { scale: isSelected ? 1 : 0.88 }
                          }
                          transition={SPRING_TACTILE}
                          className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 transition-colors ${
                            isSelected
                              ? 'bg-[var(--brand)] text-[var(--brand-fg)]'
                              : 'border-2 border-[var(--surface-border)] text-transparent'
                          }`}
                        >
                          <Check className="w-3.5 h-3.5 stroke-[3]" />
                        </motion.span>
                      )}
                    </button>
                  );
                })}
              </div>

              <p className="text-[11px] font-medium text-[var(--ink-muted)] text-center px-2 truncate">
                {selectionSummary}
              </p>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Bottom Single Clear Action */}
        <div className="pt-3 pb-safe">
          {step === 1 ? (
            <motion.button
              type="button"
              whileTap={prefersReducedMotion ? undefined : { scale: 0.97 }}
              transition={SPRING_TACTILE}
              onClick={() => {
                haptics.tap();
                goStep(2);
              }}
              className="tactile-key-primary w-full min-h-[54px] rounded-2xl bg-[var(--brand)] hover:bg-[var(--brand-hover)] text-[var(--brand-fg)] font-display font-extrabold text-base flex items-center justify-center gap-2 cursor-pointer"
            >
              <span>{isHi ? 'आगे बढ़ें' : 'Continue'}</span>
              <ArrowRight className="w-5 h-5" />
            </motion.button>
          ) : step === 2 ? (
            isSignedIn ? (
              <motion.button
                type="button"
                whileTap={prefersReducedMotion ? undefined : { scale: 0.97 }}
                transition={SPRING_TACTILE}
                onClick={() => {
                  haptics.tap();
                  goStep(3);
                }}
                className="tactile-key-primary w-full min-h-[54px] rounded-2xl bg-[var(--brand)] hover:bg-[var(--brand-hover)] text-[var(--brand-fg)] font-display font-extrabold text-base flex items-center justify-center gap-2 cursor-pointer"
              >
                <span>{isHi ? 'आगे बढ़ें' : 'Continue'}</span>
                <ArrowRight className="w-5 h-5" />
              </motion.button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  haptics.tap();
                  if (!agreedToTerms) {
                    setLocalError(
                      isHi
                        ? 'आगे बढ़ने के लिए नियम और गोपनीयता नीति स्वीकार करें।'
                        : 'Please agree to Terms of Service & Privacy Policy to continue.'
                    );
                    return;
                  }
                  setLocalError('');
                  goStep(3);
                }}
                className={`w-full min-h-[48px] rounded-2xl text-xs font-bold transition cursor-pointer ${
                  agreedToTerms
                    ? 'text-[var(--ink)] hover:underline'
                    : 'text-[var(--ink-muted)] opacity-70'
                }`}
              >
                {isHi ? 'बिना लॉगिन जारी रखें →' : 'Continue Without Account →'}
              </button>
            )
          ) : (
            <motion.button
              type="button"
              whileTap={prefersReducedMotion ? undefined : { scale: 0.97 }}
              transition={SPRING_TACTILE}
              onClick={finishOnboarding}
              className="tactile-key-primary w-full min-h-[54px] rounded-2xl bg-[var(--brand)] hover:bg-[var(--brand-hover)] text-[var(--brand-fg)] font-display font-extrabold text-base flex items-center justify-center gap-2 cursor-pointer"
            >
              <span>{isHi ? 'Ucred खोलें' : 'Open Ucred'}</span>
              <ArrowRight className="w-5 h-5" />
            </motion.button>
          )}
        </div>
      </div>

      {/* Terms & Privacy Modal from Onboarding Step 2 */}
      <TermsAndPrivacyModal
        open={openLegalModal}
        onClose={() => setOpenLegalModal(false)}
        initialTab={legalModalTab}
        onAgreeAndContinue={() => {
          setAgreedToTerms(true);
          setLocalError('');
          persistLegalConsent();
        }}
      />
    </div>
  );
};

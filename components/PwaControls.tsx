'use client';

import React, { useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { Download, Share, WifiOff, X } from 'lucide-react';
import { usePWAInstall } from '@/hooks/usePWAInstall';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import { useModalDepthRegistration } from '@/src/components/LiquidGlassSystem';

import type { LanguageCode } from '@/lib/types';

const emptySubscribe = () => () => {};

export const PWAInstallButton: React.FC<{ compact?: boolean; language?: LanguageCode }> = ({
  compact = false,
  language = 'en',
}) => {
  const isHindi = language === 'hi';
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);
  const isClient = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );
  useModalDepthRegistration(showIOSGuide);

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className={
          compact
            ? 'inline-flex items-center gap-1.5 min-h-[44px] px-3.5 py-1.5 rounded-xl bg-[var(--brand)] text-[var(--brand-fg)] text-xs font-bold whitespace-nowrap shrink-0 tactile-key-primary hover:bg-[var(--brand-hover)] active:scale-95 transition'
            : 'inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2 rounded-xl bg-[var(--brand)] text-[var(--brand-fg)] text-sm font-bold whitespace-nowrap shrink-0 tactile-key-primary hover:bg-[var(--brand-hover)] active:scale-95 transition'
        }
      >
        <Download className="w-4 h-4" />
        <span>{isHindi ? 'Ucred इंस्टॉल करें' : 'Install Ucred'}</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className="inline-flex items-center gap-1.5 min-h-[44px] px-3.5 py-1.5 rounded-xl liquid-glass text-xs font-semibold text-[var(--ink)] whitespace-nowrap shrink-0 active:scale-95 transition"
        >
          <Share className="w-3.5 h-3.5" />
          <span>{isHindi ? 'इंस्टॉल' : 'Install'}</span>
        </button>

        {isClient &&
          showIOSGuide &&
          createPortal(
            <>
              <div
                onClick={() => setShowIOSGuide(false)}
                className="fixed inset-0 z-40 ios-glass-scrim"
              />
              <div className="fixed inset-0 z-50 pointer-events-none flex items-center justify-center p-4">
                <div className="pointer-events-auto w-full max-w-[380px] rounded-[32px] ios-glass-sheet p-6 space-y-4 sheet-slide-up">
                  <div className="flex items-center justify-between">
                    <h3 className="font-display text-lg font-extrabold text-[var(--ink)]">
                      {isHindi ? 'iPhone पर Ucred इंस्टॉल करें' : 'Install Ucred on iPhone'}
                    </h3>
                    <button
                      type="button"
                      onClick={() => setShowIOSGuide(false)}
                      aria-label={isHindi ? 'बंद करें' : 'Close'}
                      className="min-w-[44px] min-h-[44px] rounded-full ios-liquid-glass-regular flex items-center justify-center text-[var(--ink-muted)] active:scale-[0.965] transition"
                    >
                      <X className="w-5 h-5" strokeWidth={1.6} />
                    </button>
                  </div>
                  <ol className="text-sm text-[var(--ink-muted)] space-y-2 list-decimal list-inside">
                    <li>
                      {isHindi ? (
                        <>Safari टूलबार में <strong className="text-[var(--ink)]">Share</strong> बटन दबाएं।</>
                      ) : (
                        <>Tap the <strong className="text-[var(--ink)]">Share</strong> button in Safari toolbar.</>
                      )}
                    </li>
                    <li>
                      {isHindi ? (
                        <>नीचे स्क्रॉल करें और <strong className="text-[var(--ink)]">Add to Home Screen</strong> चुनें।</>
                      ) : (
                        <>Scroll down and tap <strong className="text-[var(--ink)]">Add to Home Screen</strong>.</>
                      )}
                    </li>
                  </ol>
                  <button
                    type="button"
                    onClick={() => setShowIOSGuide(false)}
                    className="w-full min-h-[46px] rounded-xl bg-[var(--brand)] text-[var(--brand-fg)] font-bold tactile-key-primary active:scale-[0.965] transition"
                  >
                    {isHindi ? 'समझ गए' : 'Got It'}
                  </button>
                </div>
              </div>
            </>,
            document.body
          )}
      </>
    );
  }

  return null;
};

export const OfflineIndicator: React.FC<{ language?: LanguageCode }> = ({ language = 'en' }) => {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;
  const isHindi = language === 'hi';

  return (
    <div
      role="status"
      aria-live="polite"
      className="no-print fixed top-2.5 left-1/2 -translate-x-1/2 z-50 flex items-center gap-2 rounded-full bg-[var(--alert-amber)] px-4 py-2 text-xs font-bold text-slate-950 shadow-lg whitespace-nowrap"
    >
      <WifiOff className="w-3.5 h-3.5 shrink-0" />
      <span>
        {isHindi
          ? 'ऑफलाइन मोड — ऑनलाइन होने पर बदलाव अपने आप सिंक होंगे'
          : 'Offline Mode — Changes sync automatically when back online'}
      </span>
    </div>
  );
};

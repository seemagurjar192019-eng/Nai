'use client';

import { useEffect } from 'react';
import { App } from '@capacitor/app';
import { Browser } from '@capacitor/browser';
import { StatusBar, Style } from '@capacitor/status-bar';
import { Capacitor } from '@capacitor/core';
import { parseNativeOAuthCallbackUrl } from '@/lib/drive-backup';
import { initSocialLogin } from '@/lib/auth-service';

export function CapacitorInitializer() {
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;

    void initSocialLogin();

    const syncStatusBar = () => {
      const isDark = document.documentElement.classList.contains('dark');
      try {
        void StatusBar.setOverlaysWebView({ overlay: false });
        void StatusBar.setStyle({ style: isDark ? Style.Dark : Style.Light });
        void StatusBar.setBackgroundColor({ color: isDark ? '#0A0A0A' : '#FFFFFF' });
      } catch {
        // Ignore on unsupported devices
      }
    };

    syncStatusBar();

    const observer = new MutationObserver((mutations) => {
      for (const m of mutations) {
        if (m.attributeName === 'class') {
          syncStatusBar();
          break;
        }
      }
    });
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });

    const backButtonListener = App.addListener('backButton', ({ canGoBack }) => {
      const evt = new CustomEvent('ucred:hardware-back', { cancelable: true });
      const notCancelled = window.dispatchEvent(evt);
      if (!notCancelled) {
        return;
      }
      if (canGoBack) {
        window.history.back();
      } else {
        void App.minimizeApp();
      }
    });

    const dispatchNativeUrl = (url: string) => {
      if (!url) return;
      if (url.startsWith('com.ucred.app://oauth-callback')) {
        Browser.close().catch(() => {});
        const parsed = parseNativeOAuthCallbackUrl(url);
        const payload = { ...parsed, url };
        try {
          (window as unknown as Record<string, unknown>).__ucredPendingNativeOAuth = payload;
        } catch {
          // Ignore window write error
        }
        window.dispatchEvent(
          new CustomEvent('ucred:native-oauth-callback', { detail: payload })
        );
        return;
      }
      try {
        (window as unknown as Record<string, unknown>).__ucredPendingEmailLinkUrl = url;
      } catch {
        // Ignore window write error
      }
      window.dispatchEvent(new CustomEvent('ucred:email-link-url', { detail: { url } }));
    };

    const urlOpenListener = App.addListener('appUrlOpen', ({ url }) => {
      dispatchNativeUrl(url);
    });

    void App.getLaunchUrl()
      .then((res) => {
        if (res?.url) dispatchNativeUrl(res.url);
      })
      .catch(() => {});

    // Auto-scroll focused inputs into view above on-screen keyboard
    const handleFocusIn = (e: FocusEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target) return;
      const tag = target.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || target.getAttribute('contenteditable') === 'true') {
        setTimeout(() => {
          target.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }, 280);
      }
    };
    window.addEventListener('focusin', handleFocusIn);

    return () => {
      observer.disconnect();
      window.removeEventListener('focusin', handleFocusIn);
      void backButtonListener.then((listener) => listener.remove());
      void urlOpenListener.then((listener) => listener.remove());
    };
  }, []);

  return null;
}

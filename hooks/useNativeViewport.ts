'use client';

import { useEffect, useRef, useState } from 'react';
import { Capacitor, type PluginListenerHandle } from '@capacitor/core';
import { Keyboard } from '@capacitor/keyboard';

export interface NativeViewportState {
  isKeyboardOpen: boolean;
  keyboardHeight: number;
  viewportHeight: number | null;
  safeTop: number;
  safeBottom: number;
  isNativeAndroid: boolean;
}

const TEXT_INPUT_TYPES = new Set([
  'text',
  'search',
  'email',
  'number',
  'tel',
  'url',
  'password',
  '',
]);

function isTextEditableElement(el: EventTarget | null): el is HTMLElement {
  if (!el || !(el instanceof HTMLElement)) return false;
  const tag = el.tagName.toLowerCase();
  if (tag === 'textarea') return !(el as HTMLTextAreaElement).readOnly && !(el as HTMLTextAreaElement).disabled;
  if (tag === 'input') {
    const input = el as HTMLInputElement;
    if (input.readOnly || input.disabled) return false;
    return TEXT_INPUT_TYPES.has((input.type || '').toLowerCase());
  }
  return el.getAttribute('contenteditable') === 'true';
}

function isTouchDevice(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return (
      window.matchMedia('(pointer: coarse)').matches ||
      Capacitor.isNativePlatform() ||
      window.innerWidth < 768
    );
  } catch {
    return false;
  }
}

function scrollFocusedFieldIntoSafeView(el: HTMLElement | null) {
  if (!el || typeof window === 'undefined') return;
  try {
    el.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'nearest' });
  } catch {
    // Ignore unsupported scrollIntoView options
  }
}

function measureEnvSafeInsets(): { top: number; bottom: number } {
  if (typeof document === 'undefined' || !document.body) {
    return { top: 0, bottom: 0 };
  }
  const probe = document.createElement('div');
  probe.style.cssText =
    'position:fixed;top:0;left:0;width:0;height:0;visibility:hidden;pointer-events:none;' +
    'padding-top:env(safe-area-inset-top,0px);padding-bottom:env(safe-area-inset-bottom,0px);';
  document.body.appendChild(probe);
  const style = window.getComputedStyle(probe);
  const top = parseFloat(style.paddingTop) || 0;
  const bottom = parseFloat(style.paddingBottom) || 0;
  document.body.removeChild(probe);
  return { top, bottom };
}

function readSystemBarsCssInsets(): { hasTop: boolean; top: number; hasBottom: boolean; bottom: number } {
  if (typeof document === 'undefined') {
    return { hasTop: false, top: 0, hasBottom: false, bottom: 0 };
  }
  const rootStyle = document.documentElement.style;
  const rawTop = rootStyle.getPropertyValue('--safe-area-inset-top').trim();
  const rawBottom = rootStyle.getPropertyValue('--safe-area-inset-bottom').trim();
  return {
    hasTop: rawTop.length > 0,
    top: rawTop.length > 0 ? Math.max(0, parseFloat(rawTop) || 0) : 0,
    hasBottom: rawBottom.length > 0,
    bottom: rawBottom.length > 0 ? Math.max(0, parseFloat(rawBottom) || 0) : 0,
  };
}

/**
 * Hard JS viewport, safe-area inset & keyboard visibility hook for Android/iOS Capacitor WebViews and mobile browsers.
 * Reads Capacitor 8 SystemBars `--safe-area-inset-*` vars + CSS `env()`, tracks keyboard height,
 * and auto-scrolls focused form fields into the visible sheet area above the soft keyboard.
 */
export function useNativeViewport(): NativeViewportState {
  const [nativeKeyboardOpen, setNativeKeyboardOpen] = useState(false);
  const [nativeKeyboardHeight, setNativeKeyboardHeight] = useState(0);
  const [viewportKeyboardOpen, setViewportKeyboardOpen] = useState(false);
  const [viewportKeyboardHeight, setViewportKeyboardHeight] = useState(0);
  const [isTouchInputFocused, setIsTouchInputFocused] = useState(false);
  const [viewportHeight, setViewportHeight] = useState<number | null>(() =>
    typeof window !== 'undefined'
      ? Math.round(window.visualViewport?.height || window.innerHeight)
      : null
  );
  const [safeTop, setSafeTop] = useState(0);
  const [safeBottom, setSafeBottom] = useState(0);
  const [isNativeAndroid] = useState(() =>
    typeof window !== 'undefined'
      ? Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android'
      : false
  );

  const baselineHeightRef = useRef<number>(
    typeof window !== 'undefined' ? window.innerHeight : 0
  );
  const blurTimerRef = useRef<number | null>(null);
  const scrollTimersRef = useRef<number[]>([]);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const isNative = Capacitor.isNativePlatform();

    const applySafeAreas = () => {
      const measured = measureEnvSafeInsets();
      const sysBars = readSystemBarsCssInsets();

      const computedTop = sysBars.hasTop
        ? Math.max(measured.top, sysBars.top)
        : measured.top;

      const computedBottom = sysBars.hasBottom
        ? Math.max(measured.bottom, sysBars.bottom)
        : measured.bottom;

      setSafeTop(computedTop);
      setSafeBottom(computedBottom);
      document.documentElement.style.setProperty('--safe-top', `${computedTop}px`);
      document.documentElement.style.setProperty('--safe-bottom', `${computedBottom}px`);
    };

    const syncViewportMetrics = () => {
      const vv = window.visualViewport;
      const winH = window.innerHeight;
      const currentH = Math.round(vv ? vv.height : winH);
      setViewportHeight(currentH);

      if (winH > baselineHeightRef.current) {
        baselineHeightRef.current = winH;
      }

      const referenceH = Math.max(winH, baselineHeightRef.current);
      const dropFromWindow = winH - currentH;
      const dropFromBaseline = referenceH - currentH;
      const maxDrop = Math.max(0, dropFromWindow, dropFromBaseline);
      const vvOpen = maxDrop > 120;
      setViewportKeyboardOpen(vvOpen);
      setViewportKeyboardHeight(vvOpen ? maxDrop : 0);

      if (!vvOpen && !isTextEditableElement(document.activeElement)) {
        baselineHeightRef.current = winH;
      }
    };

    const initFrame = window.requestAnimationFrame(() => {
      applySafeAreas();
      syncViewportMetrics();
    });

    const clearScrollTimers = () => {
      while (scrollTimersRef.current.length > 0) {
        const id = scrollTimersRef.current.pop();
        if (id !== undefined) window.clearTimeout(id);
      }
    };

    const handleFocusIn = (e: FocusEvent) => {
      if (blurTimerRef.current !== null) {
        window.clearTimeout(blurTimerRef.current);
        blurTimerRef.current = null;
      }
      if (isTextEditableElement(e.target)) {
        const targetEl = e.target;
        if (isTouchDevice()) {
          setIsTouchInputFocused(true);
        }
        clearScrollTimers();
        scrollTimersRef.current.push(
          window.setTimeout(() => scrollFocusedFieldIntoSafeView(targetEl), 110),
          window.setTimeout(() => scrollFocusedFieldIntoSafeView(targetEl), 320)
        );
      }
    };

    const handleFocusOut = () => {
      if (blurTimerRef.current !== null) {
        window.clearTimeout(blurTimerRef.current);
      }
      blurTimerRef.current = window.setTimeout(() => {
        if (!isTextEditableElement(document.activeElement)) {
          setIsTouchInputFocused(false);
        }
        blurTimerRef.current = null;
      }, 90);
    };

    // Re-sync if Capacitor SystemBars plugin updates `--safe-area-inset-*` after page commit
    let syncingStyle = false;
    const styleObserver = new MutationObserver(() => {
      if (syncingStyle) return;
      syncingStyle = true;
      applySafeAreas();
      syncingStyle = false;
    });
    styleObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['style'],
    });

    window.addEventListener('resize', syncViewportMetrics);
    window.addEventListener('orientationchange', applySafeAreas);
    window.visualViewport?.addEventListener('resize', syncViewportMetrics);
    window.visualViewport?.addEventListener('scroll', syncViewportMetrics);
    document.addEventListener('focusin', handleFocusIn);
    document.addEventListener('focusout', handleFocusOut);

    const pluginHandles: Array<Promise<PluginListenerHandle>> = [];
    if (isNative && Capacitor.isPluginAvailable('Keyboard')) {
      try {
        pluginHandles.push(
          Keyboard.addListener('keyboardWillShow', (info) => {
            setNativeKeyboardOpen(true);
            setNativeKeyboardHeight(Math.max(0, Math.round(info?.keyboardHeight || 0)));
          })
        );
        pluginHandles.push(
          Keyboard.addListener('keyboardDidShow', (info) => {
            setNativeKeyboardOpen(true);
            setNativeKeyboardHeight(Math.max(0, Math.round(info?.keyboardHeight || 0)));
            syncViewportMetrics();
            if (isTextEditableElement(document.activeElement)) {
              scrollFocusedFieldIntoSafeView(document.activeElement);
            }
          })
        );
        pluginHandles.push(
          Keyboard.addListener('keyboardWillHide', () => {
            setNativeKeyboardOpen(false);
            setNativeKeyboardHeight(0);
          })
        );
        pluginHandles.push(
          Keyboard.addListener('keyboardDidHide', () => {
            setNativeKeyboardOpen(false);
            setNativeKeyboardHeight(0);
            setIsTouchInputFocused(false);
            syncViewportMetrics();
          })
        );
      } catch {
        // Ignore if Keyboard plugin is unavailable in browser preview
      }
    }

    return () => {
      window.cancelAnimationFrame(initFrame);
      styleObserver.disconnect();
      clearScrollTimers();
      if (blurTimerRef.current !== null) {
        window.clearTimeout(blurTimerRef.current);
      }
      window.removeEventListener('resize', syncViewportMetrics);
      window.removeEventListener('orientationchange', applySafeAreas);
      window.visualViewport?.removeEventListener('resize', syncViewportMetrics);
      window.visualViewport?.removeEventListener('scroll', syncViewportMetrics);
      document.removeEventListener('focusin', handleFocusIn);
      document.removeEventListener('focusout', handleFocusOut);
      for (const p of pluginHandles) {
        void p.then((h) => h.remove()).catch(() => {});
      }
    };
  }, []);

  const isKeyboardOpen = nativeKeyboardOpen || viewportKeyboardOpen || isTouchInputFocused;
  const keyboardHeight = Math.max(nativeKeyboardHeight, viewportKeyboardHeight);

  return {
    isKeyboardOpen,
    keyboardHeight,
    viewportHeight,
    safeTop,
    safeBottom,
    isNativeAndroid,
  };
}

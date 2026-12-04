'use client';

import { Capacitor } from '@capacitor/core';
import { Haptics, ImpactStyle, NotificationType } from '@capacitor/haptics';

const SOUND_PREF_KEY = 'ucred_sound_enabled_v1';
const HAPTIC_PREF_KEY = 'ucred_haptics_enabled_v1';

let sharedAudioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!sharedAudioCtx) {
    try {
      sharedAudioCtx = new Ctx();
    } catch {
      return null;
    }
  }
  if (sharedAudioCtx.state === 'suspended') {
    sharedAudioCtx.resume().catch(() => {});
  }
  return sharedAudioCtx;
}

export function getSoundEnabled(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    const val = window.localStorage.getItem(SOUND_PREF_KEY);
    return val === null ? true : val === 'true';
  } catch {
    return true;
  }
}

export function setSoundEnabled(enabled: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(SOUND_PREF_KEY, String(Boolean(enabled)));
  } catch {
    // Ignore storage error
  }
}

export function getHapticsEnabled(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    const val = window.localStorage.getItem(HAPTIC_PREF_KEY);
    return val === null ? true : val === 'true';
  } catch {
    return true;
  }
}

export function setHapticsEnabled(enabled: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(HAPTIC_PREF_KEY, String(Boolean(enabled)));
  } catch {
    // Ignore storage error
  }
}

function playTactileTone(kind: 'tap' | 'keypad' | 'orb' | 'swipe' | 'select' | 'scrub' | 'success'): void {
  if (!getSoundEnabled()) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    const now = ctx.currentTime;

    if (kind === 'tap' || kind === 'keypad') {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const filter = ctx.createBiquadFilter();

      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(kind === 'keypad' ? 1400 : 1200, now);
      filter.Q.setValueAtTime(3.2, now);

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(kind === 'keypad' ? 980 : 840, now);
      osc.frequency.exponentialRampToValueAtTime(180, now + 0.009);

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.032, now + 0.0015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.009);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);

      osc.start(now);
      osc.stop(now + 0.01);
    } else if (kind === 'select') {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(1100, now);
      osc.frequency.exponentialRampToValueAtTime(450, now + 0.008);

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.024, now + 0.001);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.008);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.009);
    } else if (kind === 'scrub') {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(1380, now);
      osc.frequency.exponentialRampToValueAtTime(640, now + 0.011);

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.02, now + 0.0015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.012);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.013);
    } else if (kind === 'orb') {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(540, now);
      osc.frequency.exponentialRampToValueAtTime(820, now + 0.04);

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.038, now + 0.006);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.045);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.05);
    } else if (kind === 'swipe') {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(700, now);
      osc.frequency.exponentialRampToValueAtTime(1050, now + 0.022);

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.032, now + 0.003);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.024);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.025);
    } else if (kind === 'success') {
      const playChime = (freq: number, startOffset: number, dur: number, vol = 0.04) => {
        const osc = ctx.createOscillator();
        const harmonic = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now + startOffset);
        osc.frequency.exponentialRampToValueAtTime(freq * 1.06, now + startOffset + dur);

        harmonic.type = 'triangle';
        harmonic.frequency.setValueAtTime(freq * 2, now + startOffset);
        harmonic.frequency.exponentialRampToValueAtTime(freq * 2.12, now + startOffset + dur);

        gain.gain.setValueAtTime(0.001, now + startOffset);
        gain.gain.linearRampToValueAtTime(vol, now + startOffset + 0.005);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + startOffset + dur);

        osc.connect(gain);
        harmonic.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + startOffset);
        harmonic.start(now + startOffset);
        osc.stop(now + startOffset + dur + 0.01);
        harmonic.stop(now + startOffset + dur + 0.01);
      };
      playChime(784.0, 0, 0.075, 0.032);
      playChime(1174.66, 0.055, 0.13, 0.036);
    }
  } catch {
    // Ignore Web Audio autoplay restrictions
  }
}

function triggerNativeHaptic(kind: 'light' | 'medium' | 'selection' | 'success'): void {
  if (!getHapticsEnabled()) return;
  if (Capacitor.isNativePlatform()) {
    try {
      if (kind === 'success') {
        void Haptics.notification({ type: NotificationType.Success });
      } else if (kind === 'selection') {
        void Haptics.selectionChanged();
      } else if (kind === 'medium') {
        void Haptics.impact({ style: ImpactStyle.Medium });
      } else {
        void Haptics.impact({ style: ImpactStyle.Light });
      }
      return;
    } catch {
      // Fall back to navigator.vibrate below
    }
  }
  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    try {
      const pattern =
        kind === 'success' ? [12, 28, 16] : kind === 'medium' ? 18 : kind === 'selection' ? 6 : 8;
      navigator.vibrate(pattern);
    } catch {
      // Ignore vibrate restrictions
    }
  }
}

let lastDirectTriggerMs = 0;

function markDirectTrigger(): void {
  lastDirectTriggerMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
}

function wasRecentlyTriggered(): boolean {
  const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
  return now - lastDirectTriggerMs < 90;
}

export const haptics = {
  tap: (): void => {
    markDirectTrigger();
    triggerNativeHaptic('light');
    playTactileTone('tap');
  },

  /** Fire synchronously on onPointerDown (0ms delay). Automatically prevents duplicate onClick feedback. */
  pointerTap: (e?: { button?: number; pointerType?: string }): void => {
    if (e && e.pointerType === 'mouse' && e.button !== 0) return;
    markDirectTrigger();
    triggerNativeHaptic('light');
    playTactileTone('tap');
  },

  /** Fire on onClick only when activated via keyboard (detail === 0) or not already fired on pointerdown. */
  clickFallbackTap: (detail?: number): void => {
    if (detail === 0 || !wasRecentlyTriggered()) {
      triggerNativeHaptic('light');
      playTactileTone('tap');
    }
  },

  keypad: (): void => {
    markDirectTrigger();
    triggerNativeHaptic('selection');
    playTactileTone('keypad');
  },

  select: (): void => {
    markDirectTrigger();
    triggerNativeHaptic('selection');
    playTactileTone('select');
  },

  pointerSelect: (e?: { button?: number; pointerType?: string }): void => {
    if (e && e.pointerType === 'mouse' && e.button !== 0) return;
    markDirectTrigger();
    triggerNativeHaptic('selection');
    playTactileTone('select');
  },

  clickFallbackSelect: (detail?: number): void => {
    if (detail === 0 || !wasRecentlyTriggered()) {
      triggerNativeHaptic('selection');
      playTactileTone('select');
    }
  },

  scrubTick: (): void => {
    markDirectTrigger();
    triggerNativeHaptic('selection');
    playTactileTone('scrub');
  },

  orbTap: (): void => {
    markDirectTrigger();
    triggerNativeHaptic('medium');
    playTactileTone('orb');
  },

  swipe: (): void => {
    markDirectTrigger();
    triggerNativeHaptic('medium');
    playTactileTone('swipe');
  },

  success: (): void => {
    markDirectTrigger();
    triggerNativeHaptic('success');
    playTactileTone('success');
  },
};

export const haptic = haptics;


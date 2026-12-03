'use client';

import { Capacitor } from '@capacitor/core';
import {
  GoogleAuthProvider,
  signInWithPopup,
  signInWithRedirect,
  getRedirectResult,
  signOut as firebaseSignOut,
  type User,
  type UserCredential,
} from 'firebase/auth';
import {
  auth,
  createGoogleDriveProvider,
} from './firebase';

let isNativeLoginInProgress = false;

export async function initSocialLogin(): Promise<void> {
  // No-op for browser fallback flow
}

export interface HybridAuthResult {
  user: User;
  credential: UserCredential;
  accessToken: string | null;
  idToken: string | null;
  source: 'native' | 'web';
}

export function isUserCancelledError(err: unknown): boolean {
  if (!err) return false;
  const anyErr = err as { code?: string; message?: string };
  if (anyErr?.code === 'USER_CANCELLED') return true;
  const msg = String(anyErr?.message || anyErr || '').trim();
  return (
    msg === 'USER_CANCELLED' ||
    msg === 'User cancelled' ||
    msg.toLowerCase().includes('popup-closed-by-user') ||
    msg.toLowerCase().includes('cancelled')
  );
}

/**
 * Handles pending redirect result on app load / resume (e.g. returning from firebaseapp.com).
 */
export async function checkRedirectResultOnMount(): Promise<UserCredential | null> {
  try {
    const result = await getRedirectResult(auth);
    return result;
  } catch (err) {
    console.warn('[Auth] getRedirectResult warning:', err);
    return null;
  }
}

/**
 * Performs Google Sign-In with timeout wrapper, redirect fallback,
 * and robust handling to prevent hanging on blank screens.
 */
export async function performHybridGoogleSignIn(): Promise<HybridAuthResult> {
  if (isNativeLoginInProgress) {
    throw new Error('SIGN_IN_ALREADY_IN_PROGRESS');
  }
  isNativeLoginInProgress = true;

  const timeoutPromise = new Promise<never>((_, reject) => {
    setTimeout(() => {
      reject(new Error('SIGN_IN_TIMEOUT'));
    }, 25000);
  });

  try {
    const signInTask = (async (): Promise<HybridAuthResult> => {
      const provider = createGoogleDriveProvider();
      const isNative = Capacitor.isNativePlatform();
      const isIframe = typeof window !== 'undefined' && window.self !== window.top;

      let userCredential: UserCredential;

      try {
        // Try popup first
        userCredential = await signInWithPopup(auth, provider);
      } catch (popupErr: unknown) {
        const msg = String(popupErr instanceof Error ? popupErr.message : popupErr || '');
        const shouldRedirect =
          (isNative || !isIframe) &&
          (msg.includes('popup-blocked') ||
            msg.includes('operation-not-supported-in-this-environment') ||
            msg.includes('cancelled-popup-request') ||
            msg.includes('auth/popup-blocked') ||
            msg.includes('auth/operation-not-supported-in-this-environment'));

        if (shouldRedirect) {
          await signInWithRedirect(auth, provider);
          throw new Error('REDIRECTING');
        }
        throw popupErr;
      }

      const oauthCred = GoogleAuthProvider.credentialFromResult(userCredential);
      return {
        user: userCredential.user,
        credential: userCredential,
        accessToken: oauthCred?.accessToken || null,
        idToken: oauthCred?.idToken || null,
        source: isNative ? 'native' : 'web',
      };
    })();

    return await Promise.race([signInTask, timeoutPromise]);
  } finally {
    isNativeLoginInProgress = false;
  }
}

export async function performHybridSignOut(): Promise<void> {
  await firebaseSignOut(auth);
}

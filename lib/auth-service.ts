'use client';

import { Capacitor } from '@capacitor/core';
import { Browser } from '@capacitor/browser';
import {
  GoogleAuthProvider,
  signInWithCredential,
  signInWithPopup,
  signInWithRedirect,
  signOut as firebaseSignOut,
  type User,
  type UserCredential,
} from 'firebase/auth';
import {
  auth,
  createGoogleDriveProvider,
  GOOGLE_WEB_CLIENT_ID,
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
 * Performs Google Sign-In using Firebase web popup/redirect mechanism
 * even inside the Capacitor Android app (via WebView / Browser fallback)
 * to completely bypass Android Credential Manager [16] reauth issues.
 */
export async function performHybridGoogleSignIn(): Promise<HybridAuthResult> {
  if (Capacitor.isNativePlatform()) {
    if (isNativeLoginInProgress) {
      throw new Error('SIGN_IN_ALREADY_IN_PROGRESS');
    }
    isNativeLoginInProgress = true;

    try {
      const provider = createGoogleDriveProvider();
      // Use signInWithPopup which opens Google OAuth inside Android WebView / InAppBrowser
      const userCredential = await signInWithPopup(auth, provider);
      const oauthCred = GoogleAuthProvider.credentialFromResult(userCredential);
      
      return {
        user: userCredential.user,
        credential: userCredential,
        accessToken: oauthCred?.accessToken || null,
        idToken: oauthCred?.idToken || null,
        source: 'native',
      };
    } finally {
      isNativeLoginInProgress = false;
    }
  }

  // Web / Browser / AI Studio preview environment
  const provider = createGoogleDriveProvider();
  const isIframe = typeof window !== 'undefined' && window.self !== window.top;
  let userCredential: UserCredential;

  try {
    userCredential = await signInWithPopup(auth, provider);
  } catch (popupErr: unknown) {
    const msg = String(popupErr instanceof Error ? popupErr.message : popupErr || '');
    const shouldRedirect =
      !isIframe &&
      (msg.includes('popup-blocked') ||
        msg.includes('operation-not-supported-in-this-environment') ||
        msg.includes('cancelled-popup-request'));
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
    source: 'web',
  };
}

export async function performHybridSignOut(): Promise<void> {
  await firebaseSignOut(auth);
}

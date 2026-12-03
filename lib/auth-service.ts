'use client';

import { Capacitor } from '@capacitor/core';
import { SocialLogin } from '@capgo/capacitor-social-login';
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

let socialLoginInitialized = false;
let socialLoginInitPromise: Promise<void> | null = null;
let isNativeLoginInProgress = false;

/**
 * Initializes SocialLogin plugin ONCE on app load (Android/iOS).
 * Uses exact webClientId and mode: 'online'.
 */
export async function initSocialLogin(): Promise<void> {
  if (socialLoginInitialized) return;
  if (!Capacitor.isNativePlatform()) return;
  if (socialLoginInitPromise) return socialLoginInitPromise;

  socialLoginInitPromise = (async () => {
    try {
      await SocialLogin.initialize({
        google: {
          webClientId: GOOGLE_WEB_CLIENT_ID,
          mode: 'online',
        },
      });
      socialLoginInitialized = true;
    } catch (err) {
      console.warn('[SocialLogin] initialize warning (non-fatal):', err);
    } finally {
      socialLoginInitPromise = null;
    }
  })();

  return socialLoginInitPromise;
}

export interface HybridAuthResult {
  user: User;
  credential: UserCredential;
  accessToken: string | null;
  idToken: string | null;
  source: 'native' | 'web';
}

/**
 * Checks strictly if user manually cancelled or closed the prompt.
 * Does not match random substrings or codes to prevent masking real errors.
 */
export function isUserCancelledError(err: unknown): boolean {
  if (!err) return false;
  const anyErr = err as { code?: string; message?: string };
  if (anyErr?.code === 'USER_CANCELLED') return true;
  const msg = String(anyErr?.message || anyErr || '').trim();
  return (
    msg === 'USER_CANCELLED' ||
    msg === 'User cancelled' ||
    msg.toLowerCase().includes('popup-closed-by-user')
  );
}

/**
 * Performs Google Sign-In with strict single-click lock and exact CapGo plugin call:
 * - On Native Android APK: triggers SocialLogin.login({ provider: 'google', options: {} }),
 *   grabs idToken, and logs in via Firebase signInWithCredential.
 * - On Web / Browser: opens Firebase signInWithPopup.
 */
export async function performHybridGoogleSignIn(): Promise<HybridAuthResult> {
  if (Capacitor.isNativePlatform()) {
    if (isNativeLoginInProgress) {
      throw new Error('SIGN_IN_ALREADY_IN_PROGRESS');
    }
    isNativeLoginInProgress = true;

    try {
      if (!socialLoginInitialized) {
        await initSocialLogin();
      }

      // 1. Trigger native Google Account chooser with clean options
      const res = await SocialLogin.login({
        provider: 'google',
        options: {
          filterByAuthorizedAccounts: false,
        },
      });

      const resObj = res as {
        result?: { idToken?: string; accessToken?: { token?: string } | string };
        idToken?: string;
        accessToken?: { token?: string } | string;
      };

      const idToken = resObj?.result?.idToken || resObj?.idToken || null;

      if (!idToken) {
        throw new Error(
          'Google native sign-in did not return an idToken. Ensure your APK SHA-1 fingerprint is added to Firebase Console.'
        );
      }

      // 2. Authenticate Firebase with native Google ID Token
      const credential = GoogleAuthProvider.credential(idToken);
      const userCredential = await signInWithCredential(auth, credential);

      return {
        user: userCredential.user,
        credential: userCredential,
        accessToken: null,
        idToken,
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

/**
 * Signs out from Firebase and clears native SocialLogin session if running in native app.
 */
export async function performHybridSignOut(): Promise<void> {
  try {
    if (Capacitor.isNativePlatform()) {
      await SocialLogin.logout({ provider: 'google' }).catch(() => {});
    }
  } catch {
    // Ignore native logout failure
  }
  await firebaseSignOut(auth);
}

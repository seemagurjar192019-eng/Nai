'use client';

import { Capacitor } from '@capacitor/core';
import { SocialLogin } from '@capgo/capacitor-social-login';
import {
  GoogleAuthProvider,
  signInWithCredential,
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
  GOOGLE_WEB_CLIENT_ID,
} from './firebase';

let socialLoginInitialized = false;
let socialLoginInitPromise: Promise<void> | null = null;
let isNativeLoginInProgress = false;

/**
 * Initializes SocialLogin plugin ONCE on app load (Android/iOS).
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
 * Performs Google Sign-In:
 * - On Native Android/iOS: uses @capgo/capacitor-social-login native Credential Manager flow
 *   with 15-second timeout protection to prevent white screen freezes.
 * - On Web / Browser: uses Firebase popup/redirect.
 */
export async function performHybridGoogleSignIn(): Promise<HybridAuthResult> {
  if (Capacitor.isNativePlatform()) {
    if (isNativeLoginInProgress) {
      throw new Error('SIGN_IN_ALREADY_IN_PROGRESS');
    }
    isNativeLoginInProgress = true;

    const timeoutPromise = new Promise<never>((_, reject) => {
      setTimeout(() => {
        reject(new Error('Native Google sign-in timed out. Please check your internet connection or try again.'));
      }, 15000);
    });

    try {
      const nativeLoginTask = (async (): Promise<HybridAuthResult> => {
        if (!socialLoginInitialized) {
          await initSocialLogin();
        }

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
        let accessToken: string | null = null;
        const rawAccess = resObj?.result?.accessToken || resObj?.accessToken;
        if (typeof rawAccess === 'string') {
          accessToken = rawAccess;
        } else if (rawAccess && typeof (rawAccess as { token?: string }).token === 'string') {
          accessToken = (rawAccess as { token?: string }).token || null;
        }

        if (!idToken) {
          throw new Error(
            'Google native sign-in did not return an idToken. Ensure your APK SHA-1 fingerprint is added to Firebase Console.'
          );
        }

        const credential = GoogleAuthProvider.credential(idToken, accessToken);
        const userCredential = await signInWithCredential(auth, credential);

        return {
          user: userCredential.user,
          credential: userCredential,
          accessToken,
          idToken,
          source: 'native',
        };
      })();

      return await Promise.race([nativeLoginTask, timeoutPromise]);
    } finally {
      isNativeLoginInProgress = false;
    }
  }

  // Web / Browser / AI Studio preview environment
  const provider = createGoogleDriveProvider();
  const isIframe = typeof window !== 'undefined' && window.self !== window.top;
  let userCredential: UserCredential;

  const timeoutPromise = new Promise<never>((_, reject) => {
    setTimeout(() => {
      reject(new Error('Sign-in timed out. Please try again.'));
    }, 20000);
  });

  try {
    const webLoginTask = (async () => {
      try {
        return await signInWithPopup(auth, provider);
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
    })();

    userCredential = await Promise.race([webLoginTask, timeoutPromise]);
  } catch (err) {
    throw err;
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
  try {
    if (Capacitor.isNativePlatform()) {
      await SocialLogin.logout({ provider: 'google' }).catch(() => {});
    }
  } catch {
    // Ignore native logout failure
  }
  await firebaseSignOut(auth);
}

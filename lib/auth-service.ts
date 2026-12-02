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

/**
 * Initializes the native Google Social Login plugin (Credential Manager / Google Identity)
 * when running on native Android/iOS platforms.
 */
export async function initSocialLogin(): Promise<void> {
  if (socialLoginInitialized) return;
  if (!Capacitor.isNativePlatform()) return;

  try {
    await SocialLogin.initialize({
      google: {
        webClientId: GOOGLE_WEB_CLIENT_ID,
        mode: 'online',
        skipAuthOnlyAuthorizationAfterSignIn: true,
      },
    });
    socialLoginInitialized = true;
  } catch (err) {
    console.warn('[SocialLogin] initialize warning (non-fatal):', err);
  }
}

export interface HybridAuthResult {
  user: User;
  credential: UserCredential;
  accessToken: string | null;
  idToken: string | null;
  source: 'native' | 'web';
}

/**
 * Checks whether an error is due to user explicitly closing or cancelling the sign-in prompt.
 */
export function isUserCancelledError(err: unknown): boolean {
  if (!err) return false;
  const anyErr = err as { code?: string; message?: string };
  if (anyErr?.code === 'USER_CANCELLED') return true;
  const msg = String(anyErr?.message || anyErr || '').toLowerCase();
  return (
    msg.includes('user_cancelled') ||
    msg.includes('cancelled') ||
    msg.includes('canceled') ||
    msg.includes('dismissed') ||
    msg.includes('closed') ||
    msg.includes('16') // Common Google Credential Manager CANCELLED status code
  );
}

/**
 * Performs Google Sign-In with automatic environment detection:
 * - On Native Android APK / iOS: opens native Google Credential sheet, grabs idToken, and logs in via Firebase signInWithCredential.
 * - On Web / Browser / AI Studio preview: opens Firebase web popup with redirect fallback.
 */
export async function performHybridGoogleSignIn(): Promise<HybridAuthResult> {
  if (Capacitor.isNativePlatform()) {
    // Ensure native plugin is initialized
    await initSocialLogin();

    // 1. Trigger native Google Account chooser
    const loginResult = await SocialLogin.login({
      provider: 'google',
      options: {
        scopes: ['email', 'profile'],
      },
    });

    const resultObj = (loginResult?.result || loginResult) as {
      idToken?: string | null;
      accessToken?: { token?: string } | string | null;
    };

    const idToken = resultObj?.idToken || null;
    let accessToken: string | null = null;
    if (typeof resultObj?.accessToken === 'string') {
      accessToken = resultObj.accessToken;
    } else if (resultObj?.accessToken && typeof resultObj.accessToken.token === 'string') {
      accessToken = resultObj.accessToken.token;
    }

    if (!idToken) {
      throw new Error(
        'Google native sign-in did not return an idToken. Ensure your APK SHA-1 fingerprint is added to Firebase Console.'
      );
    }

    // 2. Authenticate Firebase with native Google ID Token
    const googleCredential = GoogleAuthProvider.credential(idToken, accessToken);
    const userCredential = await signInWithCredential(auth, googleCredential);

    return {
      user: userCredential.user,
      credential: userCredential,
      accessToken,
      idToken,
      source: 'native',
    };
  }

  // 3. Web / Browser / AI Studio preview environment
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

'use client';

import { Capacitor } from '@capacitor/core';
import { SocialLogin } from '@capgo/capacitor-social-login';
import {
  GoogleAuthProvider,
  signInWithCredential,
  signInWithPopup,
  signInWithRedirect,
  getRedirectResult,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut as firebaseSignOut,
  type User,
  type UserCredential,
} from 'firebase/auth';
import {
  auth,
  createGoogleDriveProvider,
  GOOGLE_DRIVE_APPDATA_SCOPE,
  UCRED_GOOGLE_WEB_CLIENT_ID,
} from './firebase';

let socialLoginInitialized = false;
let socialLoginInitPromise: Promise<void> | null = null;
let isNativeLoginInProgress = false;

export async function initSocialLogin(): Promise<void> {
  if (socialLoginInitialized) return;
  if (!Capacitor.isNativePlatform()) return;
  if (socialLoginInitPromise) return socialLoginInitPromise;

  socialLoginInitPromise = (async () => {
    try {
      await SocialLogin.initialize({
        google: {
          webClientId: UCRED_GOOGLE_WEB_CLIENT_ID,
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
  driveScopeError?: string | null;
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

function extractNativeTokens(res: unknown): { idToken: string | null; accessToken: string | null } {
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
  return {
    idToken: idToken?.trim() || null,
    accessToken: accessToken?.trim() || null,
  };
}

/**
 * Recovers or silently refreshes the native Google Drive OAuth accessToken across app restarts.
 */
export async function refreshNativeGoogleAccessToken(): Promise<string | null> {
  if (!Capacitor.isNativePlatform()) return null;
  try {
    if (!socialLoginInitialized) {
      await initSocialLogin();
    }
    try {
      const code = await SocialLogin.getAuthorizationCode({ provider: 'google' });
      const existingToken = typeof code?.accessToken === 'string' ? code.accessToken.trim() : '';
      if (existingToken) return existingToken;
    } catch {
      // May need refresh if idToken expired or state wasn't validated yet
    }

    await SocialLogin.refresh({ provider: 'google', options: {} }).catch(() => {});
    const refreshed = await SocialLogin.getAuthorizationCode({ provider: 'google' }).catch(() => null);
    const nextToken = typeof refreshed?.accessToken === 'string' ? refreshed.accessToken.trim() : '';
    return nextToken || null;
  } catch {
    return null;
  }
}

/**
 * Performs Google Sign-In with Drive appDataFolder scope on native Android and 60-second timeout protection.
 */
export async function performHybridGoogleSignIn(): Promise<HybridAuthResult> {
  if (Capacitor.isNativePlatform()) {
    if (isNativeLoginInProgress) {
      throw new Error('SIGN_IN_ALREADY_IN_PROGRESS');
    }
    isNativeLoginInProgress = true;

    const timeoutPromise = new Promise<never>((_, reject) => {
      setTimeout(() => {
        reject(new Error('Native Google sign-in timed out. Please check your internet connection and try again.'));
      }, 60000);
    });

    try {
      const nativeLoginTask = (async (): Promise<HybridAuthResult> => {
        if (!socialLoginInitialized) {
          await initSocialLogin();
        }

        let res: unknown;
        let driveScopeError: string | null = null;
        try {
          res = await SocialLogin.login({
            provider: 'google',
            options: {
              scopes: [GOOGLE_DRIVE_APPDATA_SCOPE],
            },
          });
        } catch (scopeErr) {
          const scopeErrMsg = scopeErr instanceof Error ? scopeErr.message : String(scopeErr || '');
          const lower = scopeErrMsg.toLowerCase();
          const isHardAuthOrCancel =
            isUserCancelledError(scopeErr) ||
            lower.includes('28444') ||
            lower.includes('28404') ||
            lower.includes('developer console') ||
            lower.includes('10:') ||
            lower.includes('reauth failed') ||
            lower.includes('you cannot use scopes');
          if (isHardAuthOrCancel) {
            throw scopeErr;
          }
          driveScopeError = scopeErrMsg || 'Google Drive backup permission was not granted.';
          res = await SocialLogin.login({
            provider: 'google',
            options: {},
          });
        }

        const { idToken, accessToken } = extractNativeTokens(res);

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
          driveScopeError,
        };
      })();

      return await Promise.race([nativeLoginTask, timeoutPromise]);
    } finally {
      isNativeLoginInProgress = false;
    }
  }

  // Web / Browser environment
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

/**
 * Professional Email + Password Authentication helper (No SDK janjhat, 100% stable).
 * Automatically creates account if it doesn't exist, or signs in if it exists.
 */
export async function performEmailPasswordSignIn(email: string, pass: string): Promise<UserCredential> {
  const cleanEmail = email.trim();
  const cleanPass = pass.trim();
  if (!cleanEmail || !cleanPass) {
    throw new Error('Please enter valid email and password.');
  }
  try {
    return await signInWithEmailAndPassword(auth, cleanEmail, cleanPass);
  } catch (err: unknown) {
    const errCode = (err as { code?: string })?.code || '';
    if (errCode === 'auth/user-not-found' || errCode === 'auth/invalid-credential') {
      // Auto-register convenience for seamless first-time onboarding
      return await createUserWithEmailAndPassword(auth, cleanEmail, cleanPass);
    }
    throw err;
  }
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

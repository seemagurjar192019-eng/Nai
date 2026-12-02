'use client';

import React, { useEffect, useState } from 'react';
import {
  getRedirectResult,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithRedirect,
} from 'firebase/auth';
import { Check, Lock, RefreshCw } from 'lucide-react';
import { auth, createGoogleDriveProvider } from '@/lib/firebase';

const NATIVE_CALLBACK_SCHEME = 'com.ucred.app://oauth-callback';
const BRIDGE_STATE_KEY = 'ucred_bridge_state';
const BRIDGE_AUTO_ATTEMPT_KEY = 'ucred_bridge_auto_attempted';

function buildCallbackTargets(
  idToken: string | undefined,
  accessToken: string | undefined,
  state: string
): { schemeUrl: string; preferredReturnUrl: string } {
  const qs = new URLSearchParams();
  if (idToken) qs.set('id_token', idToken);
  if (accessToken) qs.set('access_token', accessToken);
  if (state) qs.set('state', state);
  const queryString = qs.toString();

  const schemeUrl = `${NATIVE_CALLBACK_SCHEME}#${queryString}`;
  const isAndroid =
    typeof navigator !== 'undefined' && /Android/i.test(navigator.userAgent || '');
  const preferredReturnUrl = isAndroid
    ? `intent://oauth-callback?${queryString}#Intent;scheme=com.ucred.app;package=com.ucred.app;end`
    : schemeUrl;

  return { schemeUrl, preferredReturnUrl };
}

export default function OAuthBridgePage() {
  const [status, setStatus] = useState<'ready' | 'working' | 'returning' | 'error'>('working');
  const [errorMsg, setErrorMsg] = useState('');
  const [callbackHref, setCallbackHref] = useState('');

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const autoStart = params.get('auto') === '1';
    let storedState = '';
    try {
      storedState = window.sessionStorage.getItem(BRIDGE_STATE_KEY) || '';
    } catch {
      storedState = '';
    }
    const state = params.get('state') || storedState;
    if (state) {
      try {
        window.sessionStorage.setItem(BRIDGE_STATE_KEY, state);
      } catch {
        // Ignore sessionStorage failures
      }
    }

    const forwardCredentials = (idToken: string | undefined, accessToken: string | undefined) => {
      if (!idToken && !accessToken) {
        setStatus('error');
        setErrorMsg('Sign-in did not complete. Tap Continue with Google below.');
        return;
      }
      const { schemeUrl, preferredReturnUrl } = buildCallbackTargets(idToken, accessToken, state);
      setCallbackHref(schemeUrl);
      setStatus('returning');
      try {
        window.sessionStorage.removeItem(BRIDGE_STATE_KEY);
        window.sessionStorage.removeItem(BRIDGE_AUTO_ATTEMPT_KEY);
      } catch {
        // Ignore cleanup
      }
      window.location.replace(preferredReturnUrl);
    };

    getRedirectResult(auth)
      .then((res) => {
        if (res) {
          const cred = GoogleAuthProvider.credentialFromResult(res);
          forwardCredentials(cred?.idToken, cred?.accessToken);
          return;
        }
        let attemptedForState = '';
        try {
          attemptedForState = window.sessionStorage.getItem(BRIDGE_AUTO_ATTEMPT_KEY) || '';
        } catch {
          attemptedForState = '';
        }
        const attemptToken = state || '1';
        if (autoStart && attemptedForState !== attemptToken) {
          try {
            window.sessionStorage.setItem(BRIDGE_AUTO_ATTEMPT_KEY, attemptToken);
          } catch {
            // Ignore sessionStorage failure
          }
          const provider = createGoogleDriveProvider();
          void signInWithRedirect(auth, provider).catch((err) => {
            setStatus('error');
            setErrorMsg(err instanceof Error ? err.message : 'Unable to start Google sign-in.');
          });
          return;
        }
        setStatus('ready');
      })
      .catch((err) => {
        setStatus('error');
        setErrorMsg(err instanceof Error ? err.message : 'Unable to connect Google account.');
      });
  }, []);

  const triggerGoogleLogin = async () => {
    setErrorMsg('');
    setStatus('working');
    const params = new URLSearchParams(window.location.search);
    let storedState = '';
    try {
      storedState = window.sessionStorage.getItem(BRIDGE_STATE_KEY) || '';
    } catch {
      storedState = '';
    }
    const state = params.get('state') || storedState;

    // Try popup first on explicit tap: works reliably even when Chrome blocks 3P redirect cookies
    try {
      const res = await signInWithPopup(auth, createGoogleDriveProvider());
      const cred = GoogleAuthProvider.credentialFromResult(res);
      if (cred?.idToken || cred?.accessToken) {
        const { schemeUrl, preferredReturnUrl } = buildCallbackTargets(
          cred.idToken,
          cred.accessToken,
          state
        );
        setCallbackHref(schemeUrl);
        setStatus('returning');
        window.location.replace(preferredReturnUrl);
        return;
      }
      setStatus('error');
      setErrorMsg('Could not complete sign-in. Tap Try Again.');
    } catch (popupErr: unknown) {
      const msg = String(popupErr instanceof Error ? popupErr.message : popupErr || '');
      if (msg.includes('popup-closed-by-user')) {
        setStatus('ready');
        setErrorMsg('Sign-in was cancelled. Tap below to try again.');
        return;
      }
      try {
        await signInWithRedirect(auth, createGoogleDriveProvider());
      } catch (err) {
        setStatus('error');
        setErrorMsg(err instanceof Error ? err.message : 'Unable to start sign-in.');
      }
    }
  };

  return (
    <main className="min-h-dvh spatial-shell-bg flex items-center justify-center p-6">
      <div className="w-full max-w-sm rounded-[28px] liquid-glass-elevated p-6 text-center space-y-4">
        <div className="mx-auto w-14 h-14 rounded-2xl bg-[var(--brand-tint)] text-[var(--brand-accent)] flex items-center justify-center">
          {status === 'returning' ? (
            <Check className="w-7 h-7 text-[var(--debit-green)]" />
          ) : (
            <Lock className="w-7 h-7" />
          )}
        </div>
        <div className="space-y-1">
          <h1 className="font-display text-lg font-extrabold text-[var(--ink)]">
            {status === 'returning' ? 'Returning to Ucred...' : 'Continue with Google'}
          </h1>
          <p className="text-xs font-medium text-[var(--ink-muted)]">
            {status === 'returning'
              ? 'Account connected. Tap below if Ucred does not open automatically.'
              : 'Sign in once to back up and restore your ledger privately on Gmail.'}
          </p>
        </div>

        {errorMsg && (
          <p
            role="alert"
            className="rounded-xl bg-[var(--credit-tint)] px-3 py-2 text-xs font-bold text-[var(--credit-red)]"
          >
            {errorMsg}
          </p>
        )}

        {status === 'returning' && callbackHref && (
          <a
            href={callbackHref}
            className="w-full min-h-[48px] rounded-2xl bg-[var(--brand)] text-[var(--brand-fg)] font-extrabold text-sm inline-flex items-center justify-center gap-2 tactile-key-primary"
          >
            Open Ucred
          </a>
        )}

        {(status === 'ready' || status === 'error') && (
          <button
            type="button"
            onClick={() => void triggerGoogleLogin()}
            className="w-full min-h-[48px] rounded-2xl bg-[var(--brand)] text-[var(--brand-fg)] font-extrabold text-sm inline-flex items-center justify-center gap-2 tactile-key-primary"
          >
            <RefreshCw className="w-4 h-4" />
            <span>{status === 'error' ? 'Try Again' : 'Continue with Google'}</span>
          </button>
        )}
      </div>
    </main>
  );
}

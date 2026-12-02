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

export default function OAuthBridgePage() {
  const [status, setStatus] = useState<'ready' | 'working' | 'returning' | 'error'>('working');
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const state = params.get('state') || window.sessionStorage.getItem('ucred_bridge_state') || '';
    if (state) {
      try {
        window.sessionStorage.setItem('ucred_bridge_state', state);
      } catch {
        // Ignore sessionStorage failures
      }
    }

    const forwardCredentials = (idToken: string | undefined, accessToken: string | undefined) => {
      if (!idToken && !accessToken) {
        setStatus('error');
        setErrorMsg('Sign-in did not complete. Please tap Retry.');
        return;
      }
      setStatus('returning');
      try {
        window.sessionStorage.removeItem('ucred_bridge_state');
      } catch {
        // Ignore cleanup
      }
      const hash = new URLSearchParams();
      if (idToken) hash.set('id_token', idToken);
      if (accessToken) hash.set('access_token', accessToken);
      if (state) hash.set('state', state);
      window.location.replace(`${NATIVE_CALLBACK_SCHEME}#${hash.toString()}`);
    };

    getRedirectResult(auth)
      .then((res) => {
        if (res) {
          const cred = GoogleAuthProvider.credentialFromResult(res);
          forwardCredentials(cred?.idToken, cred?.accessToken);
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
    const state = params.get('state') || window.sessionStorage.getItem('ucred_bridge_state') || '';
    try {
      const provider = createGoogleDriveProvider();
      const res = await signInWithPopup(auth, provider);
      const cred = GoogleAuthProvider.credentialFromResult(res);
      if (cred?.idToken || cred?.accessToken) {
        setStatus('returning');
        const hash = new URLSearchParams();
        if (cred.idToken) hash.set('id_token', cred.idToken);
        if (cred.accessToken) hash.set('access_token', cred.accessToken);
        if (state) hash.set('state', state);
        window.location.replace(`${NATIVE_CALLBACK_SCHEME}#${hash.toString()}`);
        return;
      }
      setStatus('error');
      setErrorMsg('Could not complete sign-in. Tap Try Again.');
    } catch {
      try {
        const provider = createGoogleDriveProvider();
        await signInWithRedirect(auth, provider);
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
              ? 'Your account is connected. Opening Ucred...'
              : 'Sign in once to enable private encrypted backup on your Gmail account.'}
          </p>
        </div>

        {errorMsg && (
          <p role="alert" className="rounded-xl bg-[var(--credit-tint)] px-3 py-2 text-xs font-bold text-[var(--credit-red)]">
            {errorMsg}
          </p>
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

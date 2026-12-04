'use client';

import { Capacitor } from '@capacitor/core';
import { initializeApp, getApps, getApp, type FirebaseApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, type Auth } from 'firebase/auth';
import {
  doc,
  getDocFromServer,
  getFirestore,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  type Firestore,
} from 'firebase/firestore';
import firebaseConfig from '@/firebase-applet-config.json';
import { isPublicHttpsOrigin } from './drive-backup';

export const GOOGLE_DRIVE_APPDATA_SCOPE = 'https://www.googleapis.com/auth/drive.appdata';
export const UCRED_GOOGLE_WEB_CLIENT_ID =
  '888412820160-05ul6etd3rvjq98oaff2vk58p2bclusk.apps.googleusercontent.com';

export function createGoogleDriveProvider(): GoogleAuthProvider {
  const provider = new GoogleAuthProvider();
  provider.addScope(GOOGLE_DRIVE_APPDATA_SCOPE);
  provider.setCustomParameters({ prompt: 'select_account' });
  return provider;
}

export interface FirebaseRuntimeConfig {
  projectId: string;
  appId: string;
  apiKey: string;
  authDomain: string;
  storageBucket: string;
  messagingSenderId: string;
  measurementId?: string;
  oAuthClientId?: string;
  recaptchaSiteKey?: string;
  firestoreDatabaseId?: string;
}

const NATIVE_ANDROID_FIREBASE_FALLBACK: FirebaseRuntimeConfig = {
  projectId: 'ucred-43cd3',
  appId: '1:888412820160:android:c8173832dc52d076f1d325',
  apiKey: 'AIzaSyAuyYdiSedfkhNjtWVnmKF3-S0pVNDS8x0',
  authDomain: 'ucred-43cd3.firebaseapp.com',
  storageBucket: 'ucred-43cd3.firebasestorage.app',
  messagingSenderId: '888412820160',
  measurementId: '',
  oAuthClientId: UCRED_GOOGLE_WEB_CLIENT_ID,
  recaptchaSiteKey: '',
};

export function resolveFirebaseRuntimeConfig(): FirebaseRuntimeConfig {
  const rawEnv = process.env.NEXT_PUBLIC_FIREBASE_CONFIG;
  if (rawEnv && typeof rawEnv === 'string') {
    try {
      const parsed = JSON.parse(rawEnv.trim());
      if (parsed && typeof parsed === 'object' && parsed.apiKey) {
        return parsed as FirebaseRuntimeConfig;
      }
    } catch {
      // Ignore JSON parse errors and continue to individual env vars / fallback
    }
  }

  if (process.env.NEXT_PUBLIC_FIREBASE_API_KEY) {
    return {
      projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || firebaseConfig.projectId,
      appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID || firebaseConfig.appId,
      apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
      authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN || firebaseConfig.authDomain,
      storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET || firebaseConfig.storageBucket,
      messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID || firebaseConfig.messagingSenderId,
      measurementId: process.env.NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID || '',
      oAuthClientId: UCRED_GOOGLE_WEB_CLIENT_ID,
      recaptchaSiteKey: '',
      firestoreDatabaseId: process.env.NEXT_PUBLIC_FIREBASE_DATABASE_ID,
    };
  }

  if (typeof window !== 'undefined' && Capacitor.isNativePlatform()) {
    return NATIVE_ANDROID_FIREBASE_FALLBACK;
  }

  return firebaseConfig as FirebaseRuntimeConfig;
}

export const activeFirebaseConfig: FirebaseRuntimeConfig = resolveFirebaseRuntimeConfig();

export const GOOGLE_WEB_CLIENT_ID: string =
  (process.env.NEXT_PUBLIC_GOOGLE_WEB_CLIENT_ID || '').trim() ||
  UCRED_GOOGLE_WEB_CLIENT_ID;

const typedFirebaseConfig = activeFirebaseConfig;

export function resolveFirebaseContinueUrl(
  envUrl: string | undefined = process.env.NEXT_PUBLIC_APP_URL,
  windowOrigin: string | undefined =
    typeof window !== 'undefined' ? window.location.origin : undefined
): string {
  const cleanEnv = String(envUrl || '').trim().replace(/\/+$/, '');
  if (isPublicHttpsOrigin(cleanEnv)) return `${cleanEnv}/`;
  const cleanOrigin = String(windowOrigin || '').trim().replace(/\/+$/, '');
  if (isPublicHttpsOrigin(cleanOrigin)) return `${cleanOrigin}/`;
  return `https://${typedFirebaseConfig.authDomain}/__/auth/action`;
}

export function resolvePublicOAuthBridgeOrigins(
  envUrl: string | undefined = process.env.NEXT_PUBLIC_APP_URL,
  windowOrigin: string | undefined =
    typeof window !== 'undefined' ? window.location.origin : undefined
): string[] {
  const candidates: string[] = [];
  const add = (val: string | undefined | null) => {
    const clean = String(val || '').trim().replace(/\/+$/, '');
    if (isPublicHttpsOrigin(clean) && !candidates.includes(clean)) {
      candidates.push(clean);
    }
  };
  add(envUrl);
  add(windowOrigin);
  if (typedFirebaseConfig.projectId) {
    add(`https://${typedFirebaseConfig.projectId}.web.app`);
  }
  if (typedFirebaseConfig.authDomain) {
    add(`https://${typedFirebaseConfig.authDomain}`);
  }
  return candidates;
}

let appInstance: FirebaseApp;
if (getApps().length === 0) {
  appInstance = initializeApp(typedFirebaseConfig);
} else {
  appInstance = getApp();
}

export const firebaseApp: FirebaseApp = appInstance;
export const auth: Auth = getAuth(firebaseApp);

let dbInstance: Firestore;
try {
  dbInstance = typedFirebaseConfig.firestoreDatabaseId
    ? initializeFirestore(
        firebaseApp,
        {
          localCache: persistentLocalCache({
            tabManager: persistentMultipleTabManager(),
          }),
        },
        typedFirebaseConfig.firestoreDatabaseId
      )
    : initializeFirestore(firebaseApp, {
        localCache: persistentLocalCache({
          tabManager: persistentMultipleTabManager(),
        }),
      });
} catch {
  dbInstance = typedFirebaseConfig.firestoreDatabaseId
    ? getFirestore(firebaseApp, typedFirebaseConfig.firestoreDatabaseId)
    : getFirestore(firebaseApp);
}

export const db: Firestore = dbInstance;

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error:', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

let connectionTested = false;

export async function testConnection(): Promise<void> {
  if (connectionTested) return;
  connectionTested = true;
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration. Client appears offline.');
    }
  }
}

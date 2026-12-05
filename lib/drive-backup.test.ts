import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  DriveAuthError,
  findAppDataBackupFile,
  isPublicHttpsOrigin,
  parseNativeOAuthCallbackUrl,
} from './drive-backup';
import { resolveFirebaseContinueUrl, resolvePublicOAuthBridgeOrigins } from './firebase';

describe('Native OAuth Bridge & URL Validation', () => {
  it('rejects localhost, private IPs, and placeholder origins as public HTTPS bridges', () => {
    assert.equal(isPublicHttpsOrigin('https://localhost'), false);
    assert.equal(isPublicHttpsOrigin('https://localhost:3000'), false);
    assert.equal(isPublicHttpsOrigin('http://127.0.0.1:3000'), false);
    assert.equal(isPublicHttpsOrigin('https://192.168.1.10'), false);
    assert.equal(isPublicHttpsOrigin('capacitor://localhost'), false);
    assert.equal(isPublicHttpsOrigin('https://MY_APP_URL'), false);
    assert.equal(isPublicHttpsOrigin('https://ucred.example.com'), true);
  });

  it('parses id_token, access_token, state, and error from native OAuth deep-link fragments and queries', () => {
    const fromHash = parseNativeOAuthCallbackUrl(
      'com.ucred.app://oauth-callback#id_token=id_123&access_token=acc_456&state=st_789'
    );
    assert.equal(fromHash.idToken, 'id_123');
    assert.equal(fromHash.accessToken, 'acc_456');
    assert.equal(fromHash.state, 'st_789');
    assert.equal(fromHash.error, undefined);

    const fromErrorQuery = parseNativeOAuthCallbackUrl(
      'com.ucred.app://oauth-callback?error=access_denied&state=st_000'
    );
    assert.equal(fromErrorQuery.error, 'access_denied');
    assert.equal(fromErrorQuery.state, 'st_000');
  });

  it('never falls back to https://localhost for Firebase email-link continue URL or OAuth bridge origins', () => {
    const continueUrl = resolveFirebaseContinueUrl('', 'https://localhost');
    assert.ok(continueUrl.startsWith('https://'));
    assert.equal(continueUrl.includes('localhost'), false);
    assert.ok(continueUrl.includes('.firebaseapp.com') && continueUrl.endsWith('/__/auth/action'));

    const origins = resolvePublicOAuthBridgeOrigins('', 'https://localhost');
    assert.ok(origins.length >= 1);
    assert.equal(origins.some((u) => u.includes('localhost')), false);
  });
});

describe('DriveAuthError Classification', () => {
  it('classifies accessNotConfigured / SERVICE_DISABLED 403 as api_disabled', async () => {
    const mockFetch = (async () =>
      new Response(
        JSON.stringify({
          error: {
            code: 403,
            message: 'Google Drive API has not been used in project 888412820160 before or it is disabled.',
            errors: [{ reason: 'accessNotConfigured' }],
          },
        }),
        { status: 403 }
      )) as unknown as typeof fetch;

    await assert.rejects(
      () => findAppDataBackupFile('token_123', mockFetch),
      (err: unknown) =>
        err instanceof DriveAuthError && err.status === 403 && err.reason === 'api_disabled'
    );
  });

  it('classifies insufficientPermissions / ACCESS_TOKEN_SCOPE_INSUFFICIENT 403 as missing_scope', async () => {
    const mockFetch = (async () =>
      new Response(
        JSON.stringify({
          error: {
            code: 403,
            message: 'Request had insufficient authentication scopes.',
            status: 'PERMISSION_DENIED',
            details: [{ reason: 'ACCESS_TOKEN_SCOPE_INSUFFICIENT' }],
          },
        }),
        { status: 403 }
      )) as unknown as typeof fetch;

    await assert.rejects(
      () => findAppDataBackupFile('token_123', mockFetch),
      (err: unknown) =>
        err instanceof DriveAuthError && err.status === 403 && err.reason === 'missing_scope'
    );
  });

  it('classifies generic 401 token failures as unauthorized', async () => {
    const mockFetch = (async () =>
      new Response(JSON.stringify({ error: { code: 401, message: 'Invalid Credentials' } }), {
        status: 401,
      })) as unknown as typeof fetch;

    await assert.rejects(
      () => findAppDataBackupFile('expired_token', mockFetch),
      (err: unknown) =>
        err instanceof DriveAuthError && err.status === 401 && err.reason === 'unauthorized'
    );
  });
});

import {
  buildUnifiedDeviceBackup,
  mergeUnifiedDeviceSnapshots,
  parseUnifiedDeviceBackup,
} from './drive-backup';
import { createInitialGuestVault } from './guest-store';

describe('Custom Profile & Business Photo Backup Roundtrip', () => {
  it('preserves valid profilePhoto and business logoImage across parse and merge', () => {
    const validPng = `data:image/png;base64,${Buffer.from([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
    ]).toString('base64')}`;

    const vault = createInitialGuestVault();
    vault.profile.profilePhoto = validPng;
    vault.businesses[0].logoImage = validPng;

    const snap = buildUnifiedDeviceBackup({
      uid: 'uid_test',
      guestVault: vault,
      interestLoans: [],
      agriState: { version: 2, crops: [], expenses: [], sales: [], workers: [], workerEntries: [] },
      personaPrefs: { onboarded: true, categories: ['personal'], activeFocus: 'personal' },
    });

    const parsed = parseUnifiedDeviceBackup(JSON.parse(JSON.stringify(snap)));
    assert.equal(parsed.guestVault.profile.profilePhoto, validPng);
    assert.equal(parsed.guestVault.businesses[0].logoImage, validPng);

    const localNoPhoto = createInitialGuestVault();
    const localSnap = buildUnifiedDeviceBackup({
      uid: 'uid_test',
      guestVault: localNoPhoto,
      interestLoans: [],
      agriState: { version: 2, crops: [], expenses: [], sales: [], workers: [], workerEntries: [] },
      personaPrefs: { onboarded: true, categories: ['personal'], activeFocus: 'personal' },
    });

    const merged = mergeUnifiedDeviceSnapshots(localSnap, parsed);
    assert.equal(merged.guestVault.profile.profilePhoto, validPng);
  });

  it('resolves same-ID conflicts using newest-wins timestamps and preserves extended agriState records', () => {
    const localVault = createInitialGuestVault();
    const remoteVault = createInitialGuestVault();

    localVault.accounts = [
      {
        id: 'acc_shared',
        ownerId: 'uid_1',
        businessId: localVault.businesses[0].id,
        kind: 'customer',
        name: 'Ramesh (Newer Local)',
        phone: '9876543210',
        dueDate: '',
        balance: 900,
        lastNote: 'Local update',
        lastActivityAt: '2026-12-05T12:00:00Z',
      },
    ];
    remoteVault.accounts = [
      {
        id: 'acc_shared',
        ownerId: 'uid_1',
        businessId: localVault.businesses[0].id,
        kind: 'customer',
        name: 'Ramesh (Stale Remote)',
        phone: '9876543210',
        dueDate: '',
        balance: 400,
        lastNote: 'Old remote',
        lastActivityAt: '2026-12-04T09:00:00Z',
      },
    ];

    const localSnap = buildUnifiedDeviceBackup({
      uid: 'uid_test',
      guestVault: localVault,
      interestLoans: [],
      agriState: {
        version: 2,
        crops: [],
        expenses: [],
        sales: [],
        workers: [],
        workerEntries: [],
        mandiRates: [
          {
            id: 'mr_1',
            businessId: 'biz_1',
            cropName: 'Wheat',
            mandiName: 'Kota',
            ratePerUnit: 2500,
            unit: 'Quintal',
            updatedAt: '2026-12-05T08:00:00Z',
          },
        ],
      },
      personaPrefs: { onboarded: true, categories: ['personal'], activeFocus: 'personal' },
    });

    const remoteSnap = buildUnifiedDeviceBackup({
      uid: 'uid_test',
      guestVault: remoteVault,
      interestLoans: [],
      agriState: {
        version: 2,
        crops: [],
        expenses: [],
        sales: [],
        workers: [],
        workerEntries: [],
        mandiRates: [
          {
            id: 'mr_1',
            businessId: 'biz_1',
            cropName: 'Wheat',
            mandiName: 'Kota',
            ratePerUnit: 2650,
            unit: 'Quintal',
            updatedAt: '2026-12-05T14:00:00Z',
          },
        ],
      },
      personaPrefs: { onboarded: true, categories: ['personal'], activeFocus: 'personal' },
    });

    const merged = mergeUnifiedDeviceSnapshots(localSnap, remoteSnap);
    assert.equal(merged.guestVault.accounts[0].name, 'Ramesh (Newer Local)');
    assert.equal(merged.guestVault.accounts[0].balance, 900);
    assert.equal(merged.agriState.mandiRates?.[0].ratePerUnit, 2650);
  });
});


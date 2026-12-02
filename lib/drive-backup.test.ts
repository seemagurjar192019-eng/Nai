import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DriveAuthError,
  buildUnifiedDeviceBackup,
  clearMemoryGoogleAccessToken,
  countBackupRecords,
  createNativeOAuthState,
  decryptUnifiedBackupPayload,
  deleteAppDataBackupFile,
  downloadEncryptedAppDataBackup,
  encryptUnifiedBackupPayload,
  findAppDataBackupFile,
  getMemoryGoogleAccessToken,
  hasLocalBackupRecords,
  mergeUnifiedDeviceSnapshots,
  setMemoryGoogleAccessToken,
  uploadEncryptedAppDataBackup,
  verifyNativeOAuthState,
} from './drive-backup';
import { createInitialGuestVault } from './guest-store';

test('encryptUnifiedBackupPayload and decryptUnifiedBackupPayload round-trip cleanly per UID', async () => {
  const vault = createInitialGuestVault();
  vault.accounts.push({
    id: 'acc_1',
    businessId: 'guest_biz_1',
    name: 'Ramesh',
    phone: '9876543210',
    kind: 'customer',
    balance: 1500,
    lastTxAt: '2026-12-01T08:00:00.000Z',
    overdueCount: 0,
    createdAt: '2026-12-01T08:00:00.000Z',
  });

  const snapshot = buildUnifiedDeviceBackup({
    uid: 'uid_user_1',
    guestVault: vault,
    interestLoans: [],
    agriState: { version: 2, crops: [], expenses: [], sales: [], workers: [], workerEntries: [] },
    personaPrefs: { onboarded: true, categories: ['personal', 'mandi'], activeFocus: 'personal' },
  });

  assert.equal(hasLocalBackupRecords(snapshot), true);
  assert.equal(countBackupRecords(snapshot).accounts, 1);

  const encryptedJson = await encryptUnifiedBackupPayload(snapshot, 'uid_user_1');
  assert.equal(encryptedJson.includes('Ramesh'), false);
  assert.equal(encryptedJson.includes('9876543210'), false);

  const decrypted = await decryptUnifiedBackupPayload(encryptedJson, 'uid_user_1');
  assert.equal(decrypted.guestVault.accounts.length, 1);
  assert.equal(decrypted.guestVault.accounts[0].name, 'Ramesh');
  assert.equal(decrypted.guestVault.accounts[0].balance, 1500);

  await assert.rejects(() => decryptUnifiedBackupPayload(encryptedJson, 'uid_other_user'));
});

test('mergeUnifiedDeviceSnapshots preserves records from both phone and account backup without duplicates', () => {
  const vLocal = createInitialGuestVault();
  vLocal.accounts.push({
    id: 'acc_local',
    businessId: 'guest_biz_1',
    name: 'Local Party',
    phone: '9000000001',
    kind: 'customer',
    balance: 200,
    lastTxAt: '2026-12-01T08:00:00.000Z',
    overdueCount: 0,
    createdAt: '2026-12-01T08:00:00.000Z',
  });

  const vRemote = createInitialGuestVault();
  vRemote.accounts.push(
    {
      id: 'acc_local',
      businessId: 'guest_biz_1',
      name: 'Local Party',
      phone: '9000000001',
      kind: 'customer',
      balance: 200,
      lastTxAt: '2026-12-01T08:00:00.000Z',
      overdueCount: 0,
      createdAt: '2026-12-01T08:00:00.000Z',
    },
    {
      id: 'acc_remote',
      businessId: 'guest_biz_1',
      name: 'Remote Party',
      phone: '9000000002',
      kind: 'customer',
      balance: 900,
      lastTxAt: '2026-12-01T08:00:00.000Z',
      overdueCount: 0,
      createdAt: '2026-12-01T08:00:00.000Z',
    }
  );

  const merged = mergeUnifiedDeviceSnapshots(
    buildUnifiedDeviceBackup({
      uid: 'u1',
      guestVault: vLocal,
      interestLoans: [],
      agriState: { version: 2, crops: [], expenses: [], sales: [], workers: [], workerEntries: [] },
      personaPrefs: { onboarded: true, categories: ['personal'], activeFocus: 'personal' },
    }),
    buildUnifiedDeviceBackup({
      uid: 'u1',
      guestVault: vRemote,
      interestLoans: [],
      agriState: { version: 2, crops: [], expenses: [], sales: [], workers: [], workerEntries: [] },
      personaPrefs: { onboarded: true, categories: ['mandi'], activeFocus: 'mandi' },
    })
  );

  assert.equal(merged.guestVault.accounts.length, 2);
  assert.deepEqual(merged.personaPrefs.categories.sort(), ['mandi', 'personal']);
});

test('in-memory Google access token is uid-scoped and cleared on sign-out', () => {
  clearMemoryGoogleAccessToken();
  assert.equal(getMemoryGoogleAccessToken('u1'), null);

  setMemoryGoogleAccessToken('secret-token-123', 'u1', 600);
  assert.equal(getMemoryGoogleAccessToken('u1'), 'secret-token-123');
  assert.equal(getMemoryGoogleAccessToken('u2'), null);

  clearMemoryGoogleAccessToken();
  assert.equal(getMemoryGoogleAccessToken('u1'), null);
});

test('native OAuth state verification is single-use and rejects tampered states', () => {
  const state = createNativeOAuthState();
  assert.equal(state.length, 32);
  assert.equal(verifyNativeOAuthState('wrong-state'), false);
  assert.equal(verifyNativeOAuthState(state), true);
  // Single-use: second verification must fail
  assert.equal(verifyNativeOAuthState(state), false);
});

test('Drive appDataFolder REST helpers issue correct requests and throw DriveAuthError on 401', async () => {
  const calls: Array<{ url: string; method: string; body?: string }> = [];
  const mockFetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    const method = init?.method || 'GET';
    const body = typeof init?.body === 'string' ? init.body : undefined;
    calls.push({ url, method, body });

    if (url.includes('spaces=appDataFolder')) {
      return new Response(JSON.stringify({ files: [{ id: 'file_123', name: 'ucred-vault-v1.enc' }] }), {
        status: 200,
      });
    }
    if (method === 'PATCH') {
      return new Response(JSON.stringify({ id: 'file_123', name: 'ucred-vault-v1.enc' }), {
        status: 200,
      });
    }
    if (url.includes('alt=media')) {
      return new Response('{"ok":true}', { status: 200 });
    }
    if (method === 'DELETE') {
      return new Response(null, { status: 204 });
    }
    return new Response(null, { status: 404 });
  }) as typeof fetch;

  const meta = await findAppDataBackupFile('tok_1', mockFetch);
  assert.equal(meta?.id, 'file_123');
  assert.match(calls[0].url, /spaces=appDataFolder/);

  const content = await downloadEncryptedAppDataBackup('tok_1', 'file_123', mockFetch);
  assert.equal(content, '{"ok":true}');

  const updated = await uploadEncryptedAppDataBackup({
    accessToken: 'tok_1',
    existingFileId: 'file_123',
    envelopeJson: '{"v":1}',
    fetchImpl: mockFetch,
  });
  assert.equal(updated.id, 'file_123');
  assert.equal(calls[2].method, 'PATCH');

  await deleteAppDataBackupFile('tok_1', 'file_123', mockFetch);
  assert.equal(calls[3].method, 'DELETE');

  const unauthorizedFetch = (async () => new Response('Unauthorized', { status: 401 })) as typeof fetch;
  await assert.rejects(
    () => findAppDataBackupFile('expired_tok', unauthorizedFetch),
    (err: unknown) => err instanceof DriveAuthError && err.status === 401
  );
});

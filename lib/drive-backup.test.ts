import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { isPublicHttpsOrigin, parseNativeOAuthCallbackUrl } from './drive-backup';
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

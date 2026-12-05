import test from 'node:test';
import assert from 'node:assert/strict';
import {
  sanitizeCsvCell,
  stripDangerousKeys,
  hasValidImageMagicBytes,
  verifyApiRequestBoundary,
  validateSafeBackupJson,
} from './security';

test('neutralizes CSV formula injection and quotes cells', () => {
  assert.equal(sanitizeCsvCell('=SUM(A1)'), '"\'=SUM(A1)"');
  assert.equal(sanitizeCsvCell('+91 98765'), '"\'+91 98765"');
  assert.equal(sanitizeCsvCell('@cmd'), '"\'@cmd"');
  assert.equal(sanitizeCsvCell('Ramesh'), '"Ramesh"');
  // Embedded quotes are doubled per RFC-4180
  assert.equal(sanitizeCsvCell('a"b'), '"a""b"');
});

test('strips prototype-pollution keys recursively', () => {
  const dirty = JSON.parse('{"a":1,"__proto__":{"polluted":true},"nested":{"constructor":{"x":1},"ok":2}}');
  const clean = stripDangerousKeys(dirty) as Record<string, unknown>;
  assert.equal((clean as { a: number }).a, 1);
  assert.equal(Object.prototype.hasOwnProperty.call(clean, '__proto__'), false);
  const nested = clean.nested as Record<string, unknown>;
  assert.equal(Object.prototype.hasOwnProperty.call(nested, 'constructor'), false);
  assert.equal(nested.ok, 2);
  // Global prototype must not be polluted
  assert.equal(({} as Record<string, unknown>).polluted, undefined);
});

test('validates image magic bytes and rejects MIME spoofing', () => {
  const png = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAAC0lEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
  assert.equal(hasValidImageMagicBytes(png, 'image/png'), true);
  // PNG bytes claimed as JPEG must fail
  assert.equal(hasValidImageMagicBytes(png, 'image/jpeg'), false);
  assert.equal(hasValidImageMagicBytes('not-base64!!', 'image/png'), false);
});

test('rejects cross-site and non-JSON API requests', () => {
  const ok = verifyApiRequestBoundary(
    new Headers({ 'content-type': 'application/json', 'sec-fetch-site': 'same-origin' })
  );
  assert.equal(ok.ok, true);

  const crossSite = verifyApiRequestBoundary(
    new Headers({ 'content-type': 'application/json', 'sec-fetch-site': 'cross-site' })
  );
  assert.equal(crossSite.ok, false);

  const notJson = verifyApiRequestBoundary(new Headers({ 'content-type': 'text/plain' }));
  assert.equal(notJson.ok, false);

  const originMismatch = verifyApiRequestBoundary(
    new Headers({
      'content-type': 'application/json',
      origin: 'https://evil.example',
      host: 'app.ucred.in',
    })
  );
  assert.equal(originMismatch.ok, false);
});

test('rejects empty or malformed backups but accepts a valid one', () => {
  assert.throws(() => validateSafeBackupJson('{}'), /zero importable records/);
  assert.throws(() => validateSafeBackupJson('[]'), /Invalid JSON backup structure/);

  const valid = validateSafeBackupJson({
    accounts: [
      { id: 'a1', name: 'Ramesh', kind: 'customer', balance: 500, phone: '', dueDate: '', lastNote: '', lastActivityAt: '' },
    ],
  });
  assert.equal(valid.accounts.length, 1);
  assert.equal(valid.accounts[0].name, 'Ramesh');
});

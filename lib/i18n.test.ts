import test from 'node:test';
import assert from 'node:assert/strict';
import {
  LANGUAGE_OPTIONS,
  formatLastBackupLabel,
  getAppCopy,
  localizeWorkspaceLabel,
  normalizeLanguageCode,
} from './i18n';
import { getPersonaCapabilities } from './persona';

test('LANGUAGE_OPTIONS exposes strictly English and Hindi only', () => {
  assert.equal(LANGUAGE_OPTIONS.length, 2);
  assert.deepEqual(
    LANGUAGE_OPTIONS.map((o) => o.code),
    ['en', 'hi']
  );
  assert.equal(LANGUAGE_OPTIONS[0].nativeName, 'English');
  assert.equal(LANGUAGE_OPTIONS[1].nativeName, 'हिंदी');
});

test('normalizeLanguageCode falls back to en for unsupported codes', () => {
  assert.equal(normalizeLanguageCode('hi'), 'hi');
  assert.equal(normalizeLanguageCode('en'), 'en');
  assert.equal(normalizeLanguageCode('mr'), 'en');
  assert.equal(normalizeLanguageCode('hinglish'), 'en');
  assert.equal(normalizeLanguageCode(undefined), 'en');
});

test('Hindi workspace and core UI labels are crisp Khatabook-style terms', () => {
  assert.equal(localizeWorkspaceLabel('personal', 'hi'), 'पर्सनल');
  assert.equal(localizeWorkspaceLabel('mandi', 'hi'), 'खेती');
  assert.equal(localizeWorkspaceLabel('kirana', 'hi'), 'दुकान');
  assert.equal(localizeWorkspaceLabel('wholesale', 'hi'), 'थोक');

  const hi = getAppCopy('hi');
  assert.equal(hi.home, 'होम');
  assert.equal(hi.interest, 'ब्याज');
  assert.equal(hi.labour, 'मजदूर');
  assert.equal(hi.dealers, 'डीलर');
  assert.equal(hi.settings, 'सेटिंग');
  assert.equal(hi.speak, 'बोलें');
  assert.equal(hi.overdue, 'तकादा');
  assert.equal(hi.credit, 'उधार');
  assert.equal(hi.received, 'जमा');
  assert.equal(hi.receivable, 'लेने हैं');
  assert.equal(hi.payable, 'देने हैं');

  const agriCaps = getPersonaCapabilities('mandi', 'hi');
  assert.equal(agriCaps.feedTitle, 'खेती');
  assert.equal(agriCaps.leftDockLabel, 'मजदूर');
  assert.equal(agriCaps.rightDockLabel, 'डीलर');
});

test('formatLastBackupLabel handles missing and today timestamps cleanly in en and hi', () => {
  assert.equal(formatLastBackupLabel(null, Date.now(), 'en'), 'Backup: Not yet');
  assert.equal(formatLastBackupLabel(null, Date.now(), 'hi'), 'बैकअप: अभी नहीं');
  const now = new Date('2026-12-01T10:30:00.000Z').getTime();
  const sameDayIso = '2026-12-01T08:15:00.000Z';
  assert.match(formatLastBackupLabel(sameDayIso, now, 'en'), /^Backup: Today /);
  assert.match(formatLastBackupLabel(sameDayIso, now, 'hi'), /^बैकअप: आज /);
});

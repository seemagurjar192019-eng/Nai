import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildReadOnlyPartyStatementHtml,
  buildTransactionMetaParts,
  checkGallaDeficitWarning,
  computeDateOffsetIso,
  computeProjectedLedgerBalance,
  formatPartySummaryClipboardText,
  formatProjectedBalanceLabel,
  formatStealthSafeAmount,
  isOperatorAllowed,
  isValidAvatarDataUrl,
  matchesPhoneticQuery,
  normalizeIndianPhoneInput,
  pushRecentSearchTerm,
  sanitizeAvatarDataUrl,
} from './ux-helpers';

test('normalizes pasted Indian phone numbers cleanly to 10 digits', () => {
  assert.equal(normalizeIndianPhoneInput('+91 98765-43210'), '9876543210');
  assert.equal(normalizeIndianPhoneInput('09876543210'), '9876543210');
  assert.equal(normalizeIndianPhoneInput('919876543210'), '9876543210');
  assert.equal(normalizeIndianPhoneInput('98765 43210'), '9876543210');
  assert.equal(normalizeIndianPhoneInput('98765'), '98765');
});

test('computes local ISO date presets relative to base date', () => {
  const base = new Date(2026, 11, 4); // Dec 4, 2026
  assert.equal(computeDateOffsetIso(0, base), '2026-12-04');
  assert.equal(computeDateOffsetIso(7, base), '2026-12-11');
  assert.equal(computeDateOffsetIso(30, base), '2027-01-03');
});

test('validates real PNG avatar header and rejects spoofed text/SVG payloads', () => {
  const pngBytes = Buffer.from([
    0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
  ]).toString('base64');
  const validPngUrl = `data:image/png;base64,${pngBytes}`;
  assert.equal(isValidAvatarDataUrl(validPngUrl), true);
  assert.equal(sanitizeAvatarDataUrl(validPngUrl), validPngUrl);

  const spoofedPng = `data:image/png;base64,${Buffer.from('<svg onload=alert(1)>').toString('base64')}`;
  assert.equal(isValidAvatarDataUrl(spoofedPng), false);
  assert.equal(sanitizeAvatarDataUrl(spoofedPng), undefined);
  assert.equal(isValidAvatarDataUrl('javascript:alert(1)'), false);
});

test('deduplicates and caps recent search history without seeding dummy values', () => {
  let list: string[] = [];
  list = pushRecentSearchTerm(list, 'a');
  assert.deepEqual(list, []);

  list = pushRecentSearchTerm(list, 'Ramesh');
  list = pushRecentSearchTerm(list, 'Kisan');
  list = pushRecentSearchTerm(list, 'ramesh');
  assert.deepEqual(list, ['ramesh', 'Kisan']);
});

test('computes projected balance accurately for new and edited transactions', () => {
  assert.equal(computeProjectedLedgerBalance(1000, 'given', 250), 1250);
  assert.equal(computeProjectedLedgerBalance(1000, 'received', 1000), 0);
  assert.equal(
    computeProjectedLedgerBalance(1000, 'received', 200, { direction: 'given', amount: 400 }),
    400
  );

  assert.equal(formatProjectedBalanceLabel(0).status, 'settled');
  assert.equal(formatProjectedBalanceLabel(500).label, '₹500 Due');
  assert.equal(formatProjectedBalanceLabel(-300).label, '₹300 Advance');
});

test('formats clean copyable party summary text', () => {
  const text = formatPartySummaryClipboardText({
    partyName: 'Ram Traders',
    phone: '9876543210',
    balance: 2500,
    workspaceName: 'Kisan Agro',
    upiId: 'kisan@upi',
  });
  assert.match(text, /Kisan Agro/);
  assert.match(text, /Pending Receivable: ₹2,500/);
  assert.match(text, /Pay via UPI: kisan@upi/);
});

test('matches Phonetic Hinglish & Devanagari search variants accurately', () => {
  assert.equal(matchesPhoneticQuery('Ramesh Patel', 'Rmesh'), true);
  assert.equal(matchesPhoneticQuery('Ramesh Patel', 'रमेश'), true);
  assert.equal(matchesPhoneticQuery('Shyam Kirana', 'Syam'), true);
  assert.equal(matchesPhoneticQuery('Ramesh Patel', 'Suresh'), false);
});

test('checks Galla physical cash deficit warnings, RBAC roles, Stealth amounts, and XSS-safe HTML export', () => {
  const cashDeficit = checkGallaDeficitWarning(500, 1200, 'cash');
  assert.equal(cashDeficit.isDeficit, true);
  assert.equal(cashDeficit.deficitAmount, 700);

  const upiAllowed = checkGallaDeficitWarning(500, 1200, 'upi');
  assert.equal(upiAllowed.isDeficit, false);

  assert.equal(isOperatorAllowed('owner', 'clear_vault'), true);
  assert.equal(isOperatorAllowed('munim', 'edit_entry'), true);
  assert.equal(isOperatorAllowed('munim', 'clear_vault'), false);
  assert.equal(isOperatorAllowed('cashier', 'create_entry'), true);
  assert.equal(isOperatorAllowed('cashier', 'delete_entry'), false);

  assert.equal(formatStealthSafeAmount('₹12,500', true, false), '₹0');
  assert.equal(formatStealthSafeAmount('₹12,500', false, true), '₹••••');
  assert.equal(formatStealthSafeAmount('₹12,500', false, false), '₹12,500');

  const html = buildReadOnlyPartyStatementHtml({
    shopName: 'Kisan <script>alert(1)</script> Store',
    partyName: 'Ramesh',
    balance: 1500,
    fyLabel: 'FY 2026-27',
    upiId: 'shop@upi',
    transactions: [{ billDate: '2026-10-01', direction: 'given', amount: 1500, note: 'Seeds' }],
  });
  assert.equal(html.includes('<script>alert(1)</script>'), false);
  assert.ok(html.includes('Receivable Due: ₹1,500'));
});

test('never emits Shop Owner default label in transaction row metadata', () => {
  assert.deepEqual(
    buildTransactionMetaParts({
      timeLabel: '11:44 am',
      createdByName: 'Shop Owner',
      gallaSynced: false,
      showStaffAudit: false,
    }),
    ['11:44 am']
  );

  assert.deepEqual(
    buildTransactionMetaParts({
      timeLabel: '11:44 am',
      createdByName: 'Shop Owner',
      gallaSynced: false,
      showStaffAudit: true,
    }),
    ['11:44 am']
  );

  assert.deepEqual(
    buildTransactionMetaParts({
      timeLabel: '11:44 am',
      createdByName: 'मालिक',
      gallaSynced: true,
      showStaffAudit: true,
    }),
    ['11:44 am', 'Cashbook']
  );

  assert.deepEqual(
    buildTransactionMetaParts({
      timeLabel: '11:44 am',
      createdByName: 'Ramesh Staff',
      gallaSynced: true,
      showStaffAudit: true,
    }),
    ['11:44 am', 'Ramesh Staff', 'Cashbook']
  );
});

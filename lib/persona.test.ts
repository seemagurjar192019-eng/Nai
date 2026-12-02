import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateMandiAadatTotals,
  filterAccountsByPersona,
  getPersonaAdaptation,
  getPersonaCapabilities,
  getTimeGreeting,
  isPersonaComingSoon,
  normalizePersonaPrefs,
} from './persona';
import type { PersonaContext } from './types';

describe('Persona Adaptation & Greeting Helpers', () => {
  it('returns time-appropriate greetings deterministically', () => {
    assert.equal(getTimeGreeting(8), 'Good Morning');
    assert.equal(getTimeGreeting(14), 'Good Afternoon');
    assert.equal(getTimeGreeting(20), 'Good Evening');
    assert.equal(getTimeGreeting(1), 'Good Evening');
  });

  it('normalizes persona preferences with Personal default and Coming Soon gating for Store/Wholesale', () => {
    const fallback = normalizePersonaPrefs(undefined);
    assert.equal(fallback.onboarded, false);
    assert.deepEqual(fallback.categories, ['personal']);
    assert.equal(fallback.activeFocus, 'personal');

    assert.equal(isPersonaComingSoon('kirana'), true);
    assert.equal(isPersonaComingSoon('wholesale'), true);
    assert.equal(isPersonaComingSoon('personal'), false);
    assert.equal(isPersonaComingSoon('mandi'), false);

    const multi = normalizePersonaPrefs({
      onboarded: true,
      categories: ['mandi', 'wholesale', 'kirana', 'personal', 'mandi'],
      activeFocus: 'mandi',
    });
    assert.equal(multi.onboarded, true);
    assert.deepEqual(multi.categories, ['mandi', 'personal']);
    assert.equal(multi.activeFocus, 'mandi');

    const blockedOnly = normalizePersonaPrefs({
      onboarded: true,
      categories: ['kirana', 'wholesale'],
      activeFocus: 'wholesale',
    });
    assert.deepEqual(blockedOnly.categories, ['personal']);
    assert.equal(blockedOnly.activeFocus, 'personal');
  });

  it('adapts voice hints and quick notes per selected category while preserving Store/Wholesale code', () => {
    const agri = getPersonaAdaptation(['mandi', 'personal'], 'mandi');
    assert.equal(agri.focusBadge, 'Agriculture');
    assert.ok(agri.voiceSamples.some((s) => s.toLowerCase().includes('wheat')));
    assert.ok(agri.quickNotePresets.some((p) => p.toLowerCase().includes('fertilizer')));

    const wholesale = getPersonaAdaptation(['wholesale'], 'wholesale');
    assert.equal(wholesale.focusBadge, 'Wholesale');
    assert.ok(wholesale.heroCaption.includes('GST'));
  });

  it('enforces strict persona feature gating per mode', () => {
    const personal = getPersonaCapabilities('personal');
    assert.equal(personal.showGalla, false);
    assert.equal(personal.showSuppliers, false);
    assert.equal(personal.showGstBills, false);
    assert.equal(personal.showStock, false);
    assert.equal(personal.leftDockLabel, 'Notes');
    assert.equal(personal.rightDockLabel, 'Activity');

    const agri = getPersonaCapabilities('mandi');
    assert.equal(agri.showGalla, false);
    assert.equal(agri.showSuppliers, true);
    assert.equal(agri.showGstBills, false);
    assert.equal(agri.showMandiCalculator, false);
    assert.equal(agri.leftDockLabel, 'Labour');
    assert.equal(agri.rightDockLabel, 'Dealers');

    const store = getPersonaCapabilities('kirana');
    assert.equal(store.showGalla, true);
    assert.equal(store.showGstBills, true);
    assert.equal(store.showStock, true);
    assert.equal(store.showMandiCalculator, false);
  });

  it('filters unified records by personaContext while preserving legacy records and Show All override', () => {
    const records: Array<{ id: string; personaContext?: PersonaContext }> = [
      { id: 'legacy_untagged' },
      { id: 'personal_1', personaContext: 'personal' },
      { id: 'mandi_1', personaContext: 'mandi' },
      { id: 'store_1', personaContext: 'kirana' },
    ];

    const mandiOnly = filterAccountsByPersona(records, 'mandi', false).map((r) => r.id);
    assert.deepEqual(mandiOnly, ['legacy_untagged', 'mandi_1']);

    const personalOnly = filterAccountsByPersona(records, 'personal', false).map((r) => r.id);
    assert.deepEqual(personalOnly, ['legacy_untagged', 'personal_1']);

    const combined = filterAccountsByPersona(records, 'mandi', true).map((r) => r.id);
    assert.equal(combined.length, 4);
  });

  it('calculates Mandi Bori, Wazan & Aadat commission accurately', () => {
    const res = calculateMandiAadatTotals({
      boriCount: 10,
      weightKg: 500,
      ratePerQuintal: 2400,
      aadatPct: 2,
    });
    assert.equal(res.grossAmount, 12000);
    assert.equal(res.aadatFee, 240);
    assert.equal(res.netTotal, 12240);
    assert.ok(res.formattedNote.includes('10 Bori'));
    assert.ok(res.formattedNote.includes('500kg'));
  });
});


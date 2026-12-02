import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  getOrderedPersonaOptions,
  isGenericProfileName,
  normalizePersonaPrefs,
  resolveWorkspaceDisplayName,
} from './persona';

describe('Workspace Schema, Ordering & Display Naming', () => {
  it('orders active workspaces before coming_soon workspaces', () => {
    const ordered = getOrderedPersonaOptions();
    assert.equal(ordered[0].id, 'personal');
    assert.equal(ordered[0].status, 'active');
    assert.equal(ordered[1].id, 'mandi');
    assert.equal(ordered[1].status, 'active');

    const firstComingSoonIdx = ordered.findIndex((o) => o.status === 'coming_soon');
    const lastActiveIdx = ordered.map((o) => o.status).lastIndexOf('active');
    assert.ok(lastActiveIdx < firstComingSoonIdx);
  });

  it('never leaks "My Store" inside personal or agriculture workspaces', () => {
    assert.equal(resolveWorkspaceDisplayName('My Store', 'personal', 'en'), 'Personal');
    assert.equal(resolveWorkspaceDisplayName('My Store', 'personal', 'hi'), 'पर्सनल');
    assert.equal(resolveWorkspaceDisplayName('My Store', 'mandi', 'en'), 'My Farm');
    assert.equal(resolveWorkspaceDisplayName('My Store', 'mandi', 'hi'), 'मेरा खेत');
    assert.equal(resolveWorkspaceDisplayName('Green Valley Farm', 'mandi', 'en'), 'Green Valley Farm');
    assert.equal(isGenericProfileName('My Store'), true);
    assert.equal(isGenericProfileName('Personal'), true);
    assert.equal(isGenericProfileName('पर्सनल'), true);
    assert.equal(isGenericProfileName('Personal Ledger'), true);
    assert.equal(isGenericProfileName('Naitik Sharma'), false);
  });

  it('filters out coming_soon modes during persona normalization', () => {
    const prefs = normalizePersonaPrefs({
      onboarded: true,
      categories: ['kirana', 'wholesale', 'mandi'],
      activeFocus: 'kirana',
    });
    assert.deepEqual(prefs.categories, ['mandi']);
    assert.equal(prefs.activeFocus, 'mandi');
  });
});

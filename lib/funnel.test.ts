import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import {
  FUNNEL_STORAGE_KEY,
  getCompletedFunnelSteps,
  getFunnelEvents,
  trackFunnelEvent,
} from './funnel';

// Minimal localStorage + window shim so the browser-only helper is testable in Node.
class MemoryStorage {
  private map = new Map<string, string>();
  getItem(k: string) {
    return this.map.has(k) ? this.map.get(k)! : null;
  }
  setItem(k: string, v: string) {
    this.map.set(k, v);
  }
  removeItem(k: string) {
    this.map.delete(k);
  }
  clear() {
    this.map.clear();
  }
}

function installWindow() {
  const storage = new MemoryStorage();
  (globalThis as unknown as { window: unknown }).window = {
    localStorage: storage,
  };
  return storage;
}

describe('funnel instrumentation', () => {
  beforeEach(() => {
    installWindow();
  });

  it('records a step once and ignores repeats', () => {
    assert.equal(trackFunnelEvent('onboarding_done'), true);
    assert.equal(trackFunnelEvent('onboarding_done'), false);
    assert.deepEqual(getCompletedFunnelSteps(), ['onboarding_done']);
  });

  it('keeps the four steps in the order they happen', () => {
    trackFunnelEvent('onboarding_done');
    trackFunnelEvent('first_party');
    trackFunnelEvent('first_entry');
    trackFunnelEvent('first_bill');
    assert.deepEqual(getCompletedFunnelSteps(), [
      'onboarding_done',
      'first_party',
      'first_entry',
      'first_bill',
    ]);
  });

  it('persists to localStorage under the documented key', () => {
    const storage = installWindow();
    trackFunnelEvent('first_party');
    const raw = storage.getItem(FUNNEL_STORAGE_KEY);
    assert.ok(raw);
    assert.equal(JSON.parse(raw!)[0].step, 'first_party');
  });

  it('survives corrupt storage instead of throwing', () => {
    const storage = installWindow();
    storage.setItem(FUNNEL_STORAGE_KEY, '{not json');
    assert.deepEqual(getFunnelEvents(), []);
    assert.equal(trackFunnelEvent('first_entry'), true);
  });

  it('calls the sink and swallows a throwing sink', () => {
    let seen = 0;
    trackFunnelEvent('first_bill', () => {
      seen += 1;
    });
    assert.equal(seen, 1);

    assert.doesNotThrow(() =>
      trackFunnelEvent('first_entry', () => {
        throw new Error('sink down');
      })
    );
  });

  it('is a no-op without a window (SSR)', () => {
    delete (globalThis as unknown as { window?: unknown }).window;
    assert.equal(trackFunnelEvent('onboarding_done'), false);
    assert.deepEqual(getFunnelEvents(), []);
  });
});

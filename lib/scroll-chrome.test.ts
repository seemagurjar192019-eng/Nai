import test from 'node:test';
import assert from 'node:assert/strict';
import {
  INITIAL_SCROLL_CHROME_STATE,
  reduceScrollChromeState,
} from './scroll-chrome';

test('keeps chrome visible near the top of the scroll container', () => {
  let state = INITIAL_SCROLL_CHROME_STATE;
  state = reduceScrollChromeState(state, { scrollY: 16 });
  assert.equal(state.isChromeVisible, true);
  assert.equal(state.showScrollToTop, false);

  state = reduceScrollChromeState(state, { scrollY: 24 });
  assert.equal(state.isChromeVisible, true);
});

test('hides chrome after meaningful downward scroll past hideMinY', () => {
  let state = INITIAL_SCROLL_CHROME_STATE;
  state = reduceScrollChromeState(state, { scrollY: 40 });
  assert.equal(state.isChromeVisible, true);

  state = reduceScrollChromeState(state, { scrollY: 75 });
  assert.equal(state.isChromeVisible, false);
  assert.equal(state.showScrollToTop, false);
});

test('ignores tiny downward jitter under hideDeltaPx', () => {
  let state = INITIAL_SCROLL_CHROME_STATE;
  state = reduceScrollChromeState(state, { scrollY: 60 });
  assert.equal(state.isChromeVisible, false);

  // Reveal upward
  state = reduceScrollChromeState(state, { scrollY: 45 });
  assert.equal(state.isChromeVisible, true);

  // Small 6px bump down stays visible
  state = reduceScrollChromeState(state, { scrollY: 51 });
  assert.equal(state.isChromeVisible, true);
});

test('reveals chrome immediately on deliberate upward scroll and enables top pill when deep', () => {
  let state = INITIAL_SCROLL_CHROME_STATE;
  state = reduceScrollChromeState(state, { scrollY: 120 });
  state = reduceScrollChromeState(state, { scrollY: 360 });
  assert.equal(state.isChromeVisible, false);
  assert.equal(state.showScrollToTop, false);

  state = reduceScrollChromeState(state, { scrollY: 342 });
  assert.equal(state.isChromeVisible, true);
  assert.equal(state.showScrollToTop, true);

  // Back near top hides top pill
  state = reduceScrollChromeState(state, { scrollY: 12 });
  assert.equal(state.isChromeVisible, true);
  assert.equal(state.showScrollToTop, false);
});

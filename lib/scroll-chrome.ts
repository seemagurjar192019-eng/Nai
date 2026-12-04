export interface ScrollChromeState {
  lastScrollY: number;
  directionalAccum: number;
  isChromeVisible: boolean;
  showScrollToTop: boolean;
}

export interface ScrollChromeConfig {
  scrollY: number;
  hideMinY?: number;
  showNearTopY?: number;
  hideDeltaPx?: number;
  showDeltaPx?: number;
  topPillThresholdY?: number;
}

export const INITIAL_SCROLL_CHROME_STATE: ScrollChromeState = {
  lastScrollY: 0,
  directionalAccum: 0,
  isChromeVisible: true,
  showScrollToTop: false,
};

/**
 * Pure YouTube-style scroll-direction state machine for floating top/bottom chrome.
 * - Keeps chrome visible near the top of the feed (`scrollY <= showNearTopY`).
 * - Smoothly hides chrome after cumulative downward travel (`>= hideDeltaPx`) past `hideMinY`.
 * - Reveals chrome briskly after upward travel (`<= showDeltaPx`).
 * - Exposes `showScrollToTop` when deeply scrolled and chrome has re-appeared or when scrolled past threshold.
 */
export function reduceScrollChromeState(
  prev: ScrollChromeState,
  config: ScrollChromeConfig
): ScrollChromeState {
  const scrollY = Math.max(0, Number.isFinite(config.scrollY) ? config.scrollY : 0);
  const hideMinY = config.hideMinY ?? 56;
  const showNearTopY = config.showNearTopY ?? 24;
  const hideDeltaPx = config.hideDeltaPx ?? 18;
  const showDeltaPx = config.showDeltaPx ?? -10;
  const topPillThresholdY = config.topPillThresholdY ?? 280;

  const delta = scrollY - prev.lastScrollY;

  if (scrollY <= showNearTopY) {
    return {
      lastScrollY: scrollY,
      directionalAccum: 0,
      isChromeVisible: true,
      showScrollToTop: false,
    };
  }

  // Accumulate displacement along current scroll direction; reset cleanly on reversal.
  let accum = prev.directionalAccum;
  if (delta > 0) {
    accum = accum >= 0 ? accum + delta : delta;
  } else if (delta < 0) {
    accum = accum <= 0 ? accum + delta : delta;
  }

  let isChromeVisible = prev.isChromeVisible;
  if (scrollY > hideMinY && accum >= hideDeltaPx) {
    isChromeVisible = false;
    accum = 0;
  } else if (accum <= showDeltaPx) {
    isChromeVisible = true;
    accum = 0;
  }

  const showScrollToTop = scrollY > topPillThresholdY && isChromeVisible;

  return {
    lastScrollY: scrollY,
    directionalAccum: accum,
    isChromeVisible,
    showScrollToTop,
  };
}

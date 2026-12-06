/**
 * First-entry funnel instrumentation.
 *
 * Tracks the four steps that decide whether a new shopkeeper ever gets value
 * out of the app: onboarding → first party → first entry → first bill.
 *
 * Deliberately tiny and dependency-free: events are written to localStorage
 * (once per step, so a returning user does not re-fire them) and mirrored to
 * `window.__ucredFunnel` so a future analytics sink can drain them without
 * touching call sites. No PII, no network call, no new dependency.
 */

export type FunnelStep = 'onboarding_done' | 'first_party' | 'first_entry' | 'first_bill';

export const FUNNEL_STORAGE_KEY = 'ucred_funnel_v1';

export interface FunnelEvent {
  step: FunnelStep;
  at: string;
}

type FunnelSink = (event: FunnelEvent) => void;

declare global {
  interface Window {
    __ucredFunnel?: FunnelEvent[];
  }
}

function readEvents(): FunnelEvent[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(FUNNEL_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (e): e is FunnelEvent =>
        Boolean(e) && typeof e === 'object' && typeof (e as FunnelEvent).step === 'string'
    );
  } catch {
    return [];
  }
}

function writeEvents(events: FunnelEvent[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(FUNNEL_STORAGE_KEY, JSON.stringify(events));
  } catch {
    // Storage full or blocked (private mode) — instrumentation must never break the app.
  }
}

/**
 * Record a funnel step. Idempotent: the same step is only recorded once per
 * device, so calling it on every render is safe.
 *
 * @returns true when this call recorded the step for the first time.
 */
export function trackFunnelEvent(step: FunnelStep, sink?: FunnelSink): boolean {
  if (typeof window === 'undefined') return false;

  const events = readEvents();
  if (events.some((e) => e.step === step)) return false;

  const event: FunnelEvent = { step, at: new Date().toISOString() };
  const next = [...events, event];
  writeEvents(next);

  if (typeof window !== 'undefined') {
    window.__ucredFunnel = next;
  }
  if (sink) {
    try {
      sink(event);
    } catch {
      // A broken sink must not break the user's flow.
    }
  }
  return true;
}

/** Read the funnel events recorded on this device (oldest first). */
export function getFunnelEvents(): FunnelEvent[] {
  return readEvents();
}

/** Which funnel steps have been completed on this device. */
export function getCompletedFunnelSteps(): FunnelStep[] {
  return readEvents().map((e) => e.step);
}

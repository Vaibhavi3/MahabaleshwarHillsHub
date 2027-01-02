// The backend runs on Render's free plan, which spins the service down
// after 15 minutes of no traffic. The next request then pays a real
// cold-boot penalty (sometimes 30-60s) before it answers at all - to a
// customer that looks exactly like the store being broken, not slow.
//
// This tracks whether any in-flight API request has been running longer
// than a normal request ever should, so the UI can tell the customer what
// is actually happening instead of leaving them staring at empty skeletons
// or a frozen page.
const SLOW_THRESHOLD_MS = 4000;

let slowCount = 0;
const listeners = new Set();

const notify = () => listeners.forEach((listener) => listener());

export const subscribeColdStart = (listener) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

export const getColdStartSnapshot = () => slowCount > 0;

// Call at the start of a request; call the returned function when that
// request settles (success or failure).
export const trackRequestStart = () => {
  const state = { countedAsSlow: false };
  const timer = setTimeout(() => {
    state.countedAsSlow = true;
    slowCount += 1;
    notify();
  }, SLOW_THRESHOLD_MS);

  return () => {
    clearTimeout(timer);
    if (state.countedAsSlow) {
      slowCount = Math.max(0, slowCount - 1);
      notify();
    }
  };
};

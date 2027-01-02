import React, { useSyncExternalStore } from 'react';
import { subscribeColdStart, getColdStartSnapshot } from '../utils/coldStart';

// Shown sitewide whenever an API request has been running long enough to
// mean the backend is very likely cold-starting (see utils/coldStart.js),
// so a slow first load after a quiet spell reads as "still loading" instead
// of "this site is broken".
const ColdStartBanner = () => {
  const waking = useSyncExternalStore(subscribeColdStart, getColdStartSnapshot);

  if (!waking) return null;

  return (
    <div
      role="status"
      className="bg-brand-light/20 text-ink text-xs sm:text-sm text-center py-2 px-4 border-b border-brand-light/50"
    >
      <span className="font-semibold">Just a moment</span> — our store is waking up after a
      quiet spell, this can take up to a minute. Thanks for your patience!
    </div>
  );
};

export default ColdStartBanner;

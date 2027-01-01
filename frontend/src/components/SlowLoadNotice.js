import React, { useEffect, useState } from 'react';
import { FiClock } from 'react-icons/fi';

const SHOW_AFTER_MS = 4000;

// The skeleton grid alone looks identical whether the backend is a
// normal ~200ms away or mid cold-boot on Render's free plan (up to ~50s
// after 15 minutes idle) - to a shopper that just looks broken/frozen.
// After a few seconds of still loading, this explains the real reason
// instead of leaving the skeleton spinning with no explanation.
const SlowLoadNotice = ({ loading }) => {
  const [show, setShow] = useState(false);

  useEffect(() => {
    if (!loading) {
      setShow(false);
      return undefined;
    }
    const timer = setTimeout(() => setShow(true), SHOW_AFTER_MS);
    return () => clearTimeout(timer);
  }, [loading]);

  if (!loading || !show) return null;

  return (
    <div className="flex items-center justify-center gap-2 text-xs text-muted py-3 text-center">
      <FiClock className="shrink-0" size={14} />
      <span>Waking up our server after a quiet spell - this can take up to a minute, thanks for your patience.</span>
    </div>
  );
};

export default SlowLoadNotice;

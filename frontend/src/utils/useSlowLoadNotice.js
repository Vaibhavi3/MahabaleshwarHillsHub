import { useEffect, useState } from 'react';

// Flips to true once `loading` has stayed true for `delayMs` - used to swap
// a bare skeleton for an honest explanation ("waking up our server") during
// a Render free-tier cold start, instead of leaving shoppers staring at a
// loading grid with no idea whether the site is slow or just broken.
const useSlowLoadNotice = (loading, delayMs = 4000) => {
  const [slow, setSlow] = useState(false);

  useEffect(() => {
    if (!loading) {
      setSlow(false);
      return;
    }
    const timer = setTimeout(() => setSlow(true), delayMs);
    return () => clearTimeout(timer);
  }, [loading, delayMs]);

  return slow;
};

export default useSlowLoadNotice;

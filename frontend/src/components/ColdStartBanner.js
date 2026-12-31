import React, { useEffect, useRef, useState } from 'react';
import { FiClock } from 'react-icons/fi';
import { subscribeToPendingRequests } from '../api/axiosConfig';

// Only appears once a request has been pending long enough that it's
// almost certainly a Render free-tier cold boot, not a normal fetch - so
// everyday fast navigation never flashes this. See axiosConfig.js for how
// pending requests are tracked.
const SHOW_AFTER_MS = 3500;
const LONG_WAIT_AFTER_MS = 20000;

const ColdStartBanner = () => {
  const [visible, setVisible] = useState(false);
  const [longWait, setLongWait] = useState(false);
  const timers = useRef({ show: null, long: null });

  useEffect(() => {
    const clearTimers = () => {
      clearTimeout(timers.current.show);
      clearTimeout(timers.current.long);
      timers.current.show = null;
      timers.current.long = null;
    };

    const unsubscribe = subscribeToPendingRequests((pendingCount) => {
      if (pendingCount > 0) {
        if (!timers.current.show) {
          timers.current.show = setTimeout(() => setVisible(true), SHOW_AFTER_MS);
          timers.current.long = setTimeout(() => setLongWait(true), LONG_WAIT_AFTER_MS);
        }
      } else {
        clearTimers();
        setVisible(false);
        setLongWait(false);
      }
    });

    return () => {
      clearTimers();
      unsubscribe();
    };
  }, []);

  if (!visible) return null;

  return (
    <div
      role="status"
      className="bg-ink text-white text-xs sm:text-sm px-4 py-2 flex items-center justify-center gap-2 text-center"
    >
      <FiClock className="shrink-0 animate-pulse" size={14} />
      <span>
        {longWait
          ? "Still waking up - sorry for the wait, almost there..."
          : 'Waking up our workshop - first visit after a quiet spell can take up to a minute.'}
      </span>
    </div>
  );
};

export default ColdStartBanner;

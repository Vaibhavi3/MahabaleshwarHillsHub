import React, { useState } from 'react';
import { FiTruck, FiCopy, FiCheck } from 'react-icons/fi';

// Surfaces the courier name + tracking ID once an order has shipped, the
// same detail Myntra/Nykaa/Ajio show on a shipped order - we never guess
// a per-courier deep link (no major Indian courier publishes a stable,
// documented one), so a "Copy" button for pasting into that courier's own
// tracking page is the honest equivalent.
const ShipmentTracking = ({ carrier, trackingNumber }) => {
  const [copied, setCopied] = useState(false);

  if (!trackingNumber) return null;

  const handleCopy = () => {
    navigator.clipboard
      .writeText(trackingNumber)
      .then(() => {
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      })
      .catch(() => {});
  };

  return (
    <div className="flex flex-wrap items-center gap-2 bg-surface rounded-lg px-4 py-3 text-sm">
      <FiTruck className="text-brand shrink-0" size={16} />
      <span className="text-ink">
        {carrier ? <span className="font-semibold">{carrier}</span> : 'Courier'} tracking ID:{' '}
        <span className="font-semibold">{trackingNumber}</span>
      </span>
      <button
        type="button"
        onClick={handleCopy}
        className="flex items-center gap-1 text-xs font-semibold uppercase text-brand hover:underline ml-auto"
      >
        {copied ? (
          <>
            <FiCheck size={13} /> Copied
          </>
        ) : (
          <>
            <FiCopy size={13} /> Copy ID
          </>
        )}
      </button>
    </div>
  );
};

export default ShipmentTracking;

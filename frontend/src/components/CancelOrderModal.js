import React, { useState } from 'react';
import { FiX } from 'react-icons/fi';

const CANCEL_REASONS = [
  'Ordered by mistake',
  'Found a better price elsewhere',
  'Delivery is taking too long',
  'Want to change the address or payment method',
  'Other',
];

/**
 * Confirmation modal for the self-service "Cancel Order" flow, styled
 * after Myntra/Nykaa/Ajio's cancel-before-shipped UX: pick a reason,
 * then confirm. Only rendered while an order is still pending/confirmed.
 *
 * Also doubles as the "cancel just this item" flow when an `item` is
 * passed - same reasons, same confirmation, just scoped to one line and
 * its own paid amount instead of the whole order.
 *
 * When something was actually paid, also offers Nykaa's "opt to get the
 * refund amount into Wallet" choice: refund to the original payment
 * method (the usual bank/card timeline) or an instant store credit Gift
 * Card, usable right away on the next order.
 */
const CancelOrderModal = ({ order, item, onClose, onConfirm }) => {
  const [reason, setReason] = useState('');
  const [refundMethod, setRefundMethod] = useState('original');
  const [submitting, setSubmitting] = useState(false);

  const handleConfirm = async () => {
    if (!reason) return;
    setSubmitting(true);
    try {
      await onConfirm(reason, refundMethod);
    } finally {
      setSubmitting(false);
    }
  };

  const amount = item ? item.price * item.quantity : order.total_amount;
  const wasPaid = order.payment_status === 'completed';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center px-4">
      <div className="absolute inset-0 bg-black/40" onClick={onClose} />
      <div className="relative bg-white rounded-lg shadow-lg w-full max-w-md p-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-extrabold text-lg text-ink">{item ? 'Cancel This Item' : 'Cancel Order'}</h2>
          <button onClick={onClose} aria-label="Close">
            <FiX size={20} className="text-muted" />
          </button>
        </div>
        <p className="text-sm text-muted mb-4">
          {item ? (
            <>
              <span className="font-semibold text-ink">{item.product_name}</span> from order{' '}
              <span className="font-semibold text-ink">{order.order_number}</span> hasn&rsquo;t shipped yet, so it
              can be cancelled on its own - the rest of the order will still be on its way.
            </>
          ) : (
            <>
              Order <span className="font-semibold text-ink">{order.order_number}</span> hasn&rsquo;t shipped yet, so
              it can be cancelled.
            </>
          )}{' '}
          Help us improve by telling us why.
        </p>
        {wasPaid && (
          <>
            <p className="text-sm text-muted mb-3">
              You&rsquo;ve already paid ₹{amount.toFixed(2)} for {item ? 'this item' : 'this order'}. How would you
              like it refunded?
            </p>
            <div className="space-y-2 mb-4">
              <label
                className={`flex items-start gap-2 text-sm cursor-pointer border rounded-lg px-3 py-2.5 ${
                  refundMethod === 'original' ? 'border-brand bg-brand/5' : 'border-gray-200'
                }`}
              >
                <input
                  type="radio"
                  name="refund-method"
                  value="original"
                  checked={refundMethod === 'original'}
                  onChange={() => setRefundMethod('original')}
                  className="accent-brand w-4 h-4 mt-0.5"
                />
                <span className="text-ink">
                  <span className="font-semibold">Original payment method</span>
                  <br />
                  <span className="text-muted text-xs">Follows your bank/card issuer's usual refund timeline.</span>
                </span>
              </label>
              <label
                className={`flex items-start gap-2 text-sm cursor-pointer border rounded-lg px-3 py-2.5 ${
                  refundMethod === 'store_credit' ? 'border-brand bg-brand/5' : 'border-gray-200'
                }`}
              >
                <input
                  type="radio"
                  name="refund-method"
                  value="store_credit"
                  checked={refundMethod === 'store_credit'}
                  onChange={() => setRefundMethod('store_credit')}
                  className="accent-brand w-4 h-4 mt-0.5"
                />
                <span className="text-ink">
                  <span className="font-semibold">Instant store credit</span>
                  <br />
                  <span className="text-muted text-xs">
                    Issued immediately as a Gift Card - use it on your next order right away.
                  </span>
                </span>
              </label>
            </div>
          </>
        )}
        <div className="space-y-2 mb-6">
          {CANCEL_REASONS.map((r) => (
            <label key={r} className="flex items-center gap-2 text-sm cursor-pointer">
              <input
                type="radio"
                name="cancel-reason"
                value={r}
                checked={reason === r}
                onChange={() => setReason(r)}
                className="accent-brand w-4 h-4"
              />
              <span className="text-ink">{r}</span>
            </label>
          ))}
        </div>
        <div className="flex gap-3">
          <button onClick={onClose} className="btn-secondary flex-1 py-2.5 text-sm">
            Keep Order
          </button>
          <button
            onClick={handleConfirm}
            disabled={!reason || submitting}
            className="flex-1 py-2.5 text-sm rounded font-bold uppercase tracking-wide bg-red-600 text-white disabled:opacity-50"
          >
            {submitting ? 'Cancelling…' : item ? 'Cancel Item' : 'Cancel Order'}
          </button>
        </div>
      </div>
    </div>
  );
};

export default CancelOrderModal;

import React from 'react';
import { Link } from 'react-router-dom';

const STATUS_STYLES = {
  requested: 'bg-yellow-100 text-yellow-800',
  approved: 'bg-blue-100 text-blue-800',
  picked_up: 'bg-indigo-100 text-indigo-800',
  completed: 'bg-green-100 text-green-800',
  rejected: 'bg-red-100 text-red-800',
};

const STATUS_LABELS = {
  requested: 'Requested',
  approved: 'Approved',
  picked_up: 'Picked Up',
  rejected: 'Rejected',
};

const label = (request) => {
  if (request.status === 'completed') {
    if (request.request_type === 'exchange') return 'Exchanged';
    return request.refund_status === 'refunded' ? 'Refunded' : 'Completed';
  }
  return STATUS_LABELS[request.status] || request.status;
};

const ReturnRequestStatus = ({ request, orderId }) => (
  <div className="mt-3 flex items-center gap-2 flex-wrap">
    <span className={`px-2.5 py-1 rounded-full text-xs font-semibold ${STATUS_STYLES[request.status] || 'bg-gray-100 text-gray-800'}`}>
      {request.request_type === 'exchange' ? 'Exchange' : 'Return'}: {label(request)}
    </span>
    {request.status === 'completed' && request.request_type === 'return' && (
      request.refund_status === 'refunded' ? (
        <span className="text-xs text-emerald-700 font-semibold">
          {request.store_credit_code ? (
            <>
              ₹{request.refund_amount.toFixed(0)} refunded as instant store credit - code{' '}
              {request.store_credit_code}
            </>
          ) : (
            <>₹{request.refund_amount.toFixed(0)} refunded to your original payment method</>
          )}
        </span>
      ) : request.refund_status === 'failed' ? (
        <span className="text-xs text-muted">
          Refund hit an issue -{' '}
          <Link to={orderId ? `/help?order=${orderId}` : '/help'} className="text-brand font-semibold hover:underline">
            contact support
          </Link>
        </span>
      ) : null
    )}
    {['requested', 'approved', 'picked_up'].includes(request.status) &&
      request.request_type === 'return' &&
      request.refund_preference === 'store_credit' && (
        <span className="text-xs text-muted">Will refund as instant store credit once approved</span>
      )}
    {request.status === 'rejected' && (
      <span className="text-xs text-muted">
        Questions?{' '}
        <Link to={orderId ? `/help?order=${orderId}` : '/help'} className="text-brand font-semibold hover:underline">
          Contact support
        </Link>
      </span>
    )}
  </div>
);

export default ReturnRequestStatus;

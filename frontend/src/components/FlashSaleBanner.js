import React, { useEffect, useMemo, useState } from 'react';
import { FiZap, FiCopy } from 'react-icons/fi';
import toast from 'react-hot-toast';
import api from '../api/axiosConfig';

const formatDiscount = (coupon) => {
  const { discount_type, discount_value, max_discount, min_order_value } = coupon;
  let text = discount_type === 'percent' ? `${discount_value}% OFF` : `₹${discount_value} OFF`;
  if (discount_type === 'percent' && max_discount) text += ` up to ₹${max_discount}`;
  if (min_order_value > 0) text += ` on orders above ₹${min_order_value}`;
  return text;
};

const pad = (n) => String(n).padStart(2, '0');

const splitRemaining = (ms) => {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  return { days, hours, minutes, seconds };
};

/**
 * Site-wide "Flash Sale" countdown banner, inspired by Myntra EORS's live
 * "Early Access Starts In"/sale-ends countdown. Only renders when an admin
 * has actually marked a real, still-active coupon as featured (GET
 * /coupons/featured) - the countdown always ticks down to that coupon's
 * real expires_at, the same deadline enforced at checkout, so it can
 * never show urgency that isn't real. Disappears on its own the moment
 * the deadline passes, no reload needed.
 */
const FlashSaleBanner = ({ className = '' }) => {
  const [coupon, setCoupon] = useState(null);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    let cancelled = false;
    api
      .getFeaturedCoupon()
      .then((res) => {
        if (!cancelled) setCoupon(res.data || null);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!coupon) return undefined;
    const interval = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(interval);
  }, [coupon]);

  const remainingMs = useMemo(() => {
    if (!coupon) return 0;
    return new Date(coupon.expires_at).getTime() - now;
  }, [coupon, now]);

  if (!coupon || remainingMs <= 0) return null;

  const { days, hours, minutes, seconds } = splitRemaining(remainingMs);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(coupon.code);
      toast.success(`Copied ${coupon.code} - paste it at checkout`);
    } catch {
      toast.error(`Could not copy automatically - code is ${coupon.code}`);
    }
  };

  return (
    <div className={`bg-ink text-white rounded-lg overflow-hidden ${className}`}>
      <div className="flex flex-wrap items-center gap-4 px-4 sm:px-6 py-3">
        <span className="flex items-center gap-1.5 text-brand-light font-extrabold uppercase text-sm shrink-0">
          <FiZap className="fill-current" /> Flash Sale
        </span>
        <div className="flex-1 min-w-[160px]">
          <p className="font-bold text-sm sm:text-base leading-tight">{formatDiscount(coupon)}</p>
          {coupon.description && <p className="text-xs text-white/70 leading-tight">{coupon.description}</p>}
        </div>
        <button
          type="button"
          onClick={handleCopy}
          className="flex items-center gap-1.5 bg-brand hover:bg-brand-dark transition-colors text-white text-xs font-bold uppercase px-3 py-1.5 rounded shrink-0"
        >
          {coupon.code} <FiCopy size={12} />
        </button>
        <div className="flex items-center gap-1 text-sm font-mono font-bold shrink-0" aria-live="polite">
          {days > 0 && (
            <>
              <span className="bg-white/10 rounded px-1.5 py-0.5">{days}d</span>
              <span>:</span>
            </>
          )}
          <span className="bg-white/10 rounded px-1.5 py-0.5">{pad(hours)}</span>
          <span>:</span>
          <span className="bg-white/10 rounded px-1.5 py-0.5">{pad(minutes)}</span>
          <span>:</span>
          <span className="bg-white/10 rounded px-1.5 py-0.5">{pad(seconds)}</span>
        </div>
      </div>
    </div>
  );
};

export default FlashSaleBanner;

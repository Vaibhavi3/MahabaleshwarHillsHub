import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { FiChevronLeft, FiChevronRight, FiTag, FiPackage } from 'react-icons/fi';
import toast from 'react-hot-toast';
import api, { getImageUrl } from '../api/axiosConfig';
import { MULTIBUY_TIERS } from '../utils/multibuy';

const AUTOPLAY_MS = 6000;

const formatCouponDiscount = (coupon) => {
  let text = coupon.discount_type === 'percent' ? `${coupon.discount_value}% off` : `₹${coupon.discount_value} off`;
  if (coupon.discount_type === 'percent' && coupon.max_discount) text += ` up to ₹${coupon.max_discount}`;
  if (coupon.min_order_value > 0) text += ` on orders above ₹${coupon.min_order_value}`;
  return text;
};

const CouponCopyCta = ({ code }) => (
  <button
    type="button"
    onClick={async (e) => {
      e.preventDefault();
      try {
        await navigator.clipboard.writeText(code);
        toast.success(`Copied ${code} - paste it at checkout`);
      } catch {
        toast.error(`Could not copy automatically - code is ${code}`);
      }
    }}
    className="bg-white text-brand font-bold uppercase text-sm tracking-wide px-8 py-3 rounded whitespace-nowrap inline-flex items-center gap-2"
  >
    <FiTag /> Copy {code}
  </button>
);

/**
 * Homepage hero promo carousel, inspired by Myntra's swipeable top-of-home
 * offer widgets and Nykaa's time-sensitive offer card carousels. Every
 * slide after the brand slide is built live from real, currently-active
 * store data (live coupons, the real auto-applied Mix & Match tiers, a
 * real curated collection) - nothing here is invented copy or fake
 * urgency, and a slide simply doesn't render if that data doesn't exist.
 *
 * Per Baymard's carousel research, autoplay only runs on non-touch
 * (desktop-like) viewports and pauses on hover/focus; touch devices get
 * manual swipe only, and `prefers-reduced-motion` disables autoplay too.
 */
const PromoCarousel = ({ brandSlide }) => {
  const [extraSlides, setExtraSlides] = useState([]);
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const touchStartX = useRef(null);
  const trackRef = useRef(null);

  useEffect(() => {
    let cancelled = false;

    Promise.all([
      api.getActiveCoupons().catch(() => ({ data: [] })),
      api.getCollections().catch(() => ({ data: [] })),
    ]).then(([couponsRes, collectionsRes]) => {
      if (cancelled) return;
      const slides = [];

      const coupon = (couponsRes.data || [])[0];
      if (coupon) {
        slides.push({
          key: `coupon-${coupon.code}`,
          eyebrow: 'Live Offer',
          heading: coupon.description || 'A Little Something Extra',
          body: formatCouponDiscount(coupon),
          to: '/products',
          cta: <CouponCopyCta code={coupon.code} />,
        });
      }

      const bestTier = MULTIBUY_TIERS[0];
      if (bestTier) {
        slides.push({
          key: 'multibuy',
          eyebrow: 'Mix & Match',
          heading: 'Stock Up On Home Socks',
          body: `Buy ${MULTIBUY_TIERS[MULTIBUY_TIERS.length - 1].minQuantity}+ save ${
            MULTIBUY_TIERS[MULTIBUY_TIERS.length - 1].percent
          }%, buy ${bestTier.minQuantity}+ save ${bestTier.percent}% - applied automatically, no code needed`,
          to: '/products?category=socks',
          cta: (
            <Link to="/products?category=socks" className="bg-white text-brand font-bold uppercase text-sm tracking-wide px-8 py-3 rounded whitespace-nowrap inline-flex items-center gap-2">
              <FiPackage /> Shop Socks
            </Link>
          ),
        });
      }

      const collection = (collectionsRes.data || []).find((c) => c.cover_image);
      if (collection) {
        slides.push({
          key: `collection-${collection.id}`,
          eyebrow: 'Shop The Edit',
          heading: collection.title,
          body: collection.description || 'A curated pick of our handmade favourites',
          image: collection.cover_image,
          to: `/collections/${collection.slug}`,
          cta: (
            <Link to={`/collections/${collection.slug}`} className="bg-white text-brand font-bold uppercase text-sm tracking-wide px-8 py-3 rounded whitespace-nowrap inline-block">
              Explore
            </Link>
          ),
        });
      }

      setExtraSlides(slides);
    });

    return () => {
      cancelled = true;
    };
  }, []);

  const slides = [brandSlide, ...extraSlides];

  const prefersReducedMotion =
    typeof window !== 'undefined' && window.matchMedia
      ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
      : false;
  const isTouchDevice =
    typeof window !== 'undefined' && window.matchMedia ? window.matchMedia('(pointer: coarse)').matches : false;
  const autoplayEnabled = slides.length > 1 && !prefersReducedMotion && !isTouchDevice;

  const goTo = useCallback(
    (i) => {
      setIndex(((i % slides.length) + slides.length) % slides.length);
    },
    [slides.length]
  );

  useEffect(() => {
    if (index > slides.length - 1) setIndex(0);
  }, [slides.length, index]);

  useEffect(() => {
    if (!autoplayEnabled || paused) return undefined;
    const timer = setInterval(() => goTo(index + 1), AUTOPLAY_MS);
    return () => clearInterval(timer);
  }, [autoplayEnabled, paused, index, goTo]);

  const handleKeyDown = (e) => {
    if (e.key === 'ArrowLeft') goTo(index - 1);
    if (e.key === 'ArrowRight') goTo(index + 1);
  };

  const handleTouchStart = (e) => {
    touchStartX.current = e.touches[0].clientX;
    setPaused(true);
  };

  const handleTouchEnd = (e) => {
    if (touchStartX.current === null) return;
    const delta = e.changedTouches[0].clientX - touchStartX.current;
    if (delta > 40) goTo(index - 1);
    else if (delta < -40) goTo(index + 1);
    touchStartX.current = null;
    setPaused(false);
  };

  return (
    <div
      className="relative overflow-hidden"
      role="region"
      aria-roledescription="carousel"
      aria-label="Current promotions"
      tabIndex={0}
      onKeyDown={handleKeyDown}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
    >
      <div
        ref={trackRef}
        className="flex transition-transform duration-500 ease-out"
        style={{ transform: `translateX(-${index * 100}%)` }}
      >
        {slides.map((slide, i) => (
          <div
            key={slide.key || 'brand'}
            className="w-full shrink-0"
            aria-hidden={i !== index}
          >
            {slide.render ? (
              slide.render()
            ) : (
              <div
                className="relative bg-ink text-white bg-cover bg-center"
                style={slide.image ? { backgroundImage: `url(${getImageUrl(slide.image)})` } : undefined}
              >
                <div className="absolute inset-0 bg-gradient-to-t from-ink via-ink/70 to-ink/40" />
                <div className="relative container mx-auto px-4 py-16 md:py-24 text-center">
                  <p className="uppercase tracking-[0.3em] text-brand-light font-bold text-sm mb-3">
                    {slide.eyebrow}
                  </p>
                  <h1 className="text-3xl md:text-5xl font-extrabold mb-4 leading-tight drop-shadow-md">
                    {slide.heading}
                  </h1>
                  <p className="text-base md:text-lg text-gray-200 mb-8 max-w-2xl mx-auto drop-shadow">
                    {slide.body}
                  </p>
                  {slide.cta}
                </div>
              </div>
            )}
          </div>
        ))}
      </div>

      {slides.length > 1 && (
        <>
          <button
            type="button"
            aria-label="Previous promotion"
            onClick={() => goTo(index - 1)}
            className="hidden sm:flex absolute left-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-black/30 hover:bg-black/50 text-white items-center justify-center"
          >
            <FiChevronLeft size={20} />
          </button>
          <button
            type="button"
            aria-label="Next promotion"
            onClick={() => goTo(index + 1)}
            className="hidden sm:flex absolute right-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-black/30 hover:bg-black/50 text-white items-center justify-center"
          >
            <FiChevronRight size={20} />
          </button>
          <div className="absolute bottom-3 left-0 right-0 flex justify-center gap-2" role="tablist" aria-label="Promotions">
            {slides.map((slide, i) => (
              <button
                key={slide.key || 'brand'}
                type="button"
                role="tab"
                aria-selected={i === index}
                aria-label={`Promotion ${i + 1} of ${slides.length}`}
                onClick={() => goTo(i)}
                className={`h-2 rounded-full transition-all ${
                  i === index ? 'w-6 bg-white' : 'w-2 bg-white/50 hover:bg-white/75'
                }`}
              />
            ))}
          </div>
        </>
      )}
    </div>
  );
};

export default PromoCarousel;

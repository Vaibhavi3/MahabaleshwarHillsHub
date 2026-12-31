import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { FiStar, FiCheckCircle } from 'react-icons/fi';
import api, { getReviewPhotoUrl } from '../api/axiosConfig';

/**
 * "Loved By Our Customers" - a site-wide gallery of real customer review
 * photos, inspired by Myntra/Nykaa/Ajio/Amazon surfacing customer-uploaded
 * images prominently (Nykaa's "Customer Photos" rail, Myntra's "Pictures
 * from customers", Amazon's "Customer images"). Every photo here comes
 * from GET /reviews/photos/gallery - a genuine review a shopper left on a
 * real order, never a stock photo or fabricated caption. Clicking a photo
 * goes to the product it was actually taken for.
 */
const CustomerGallery = () => {
  const [photos, setPhotos] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;

    api
      .getCustomerPhotoGallery(16)
      .then(({ data }) => {
        if (!cancelled) setPhotos(data || []);
      })
      .catch(() => {
        if (!cancelled) setPhotos([]);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  // Nothing fabricated for an empty state - if no customer has uploaded a
  // review photo yet, the section simply doesn't render.
  if (!loading && photos.length === 0) return null;

  return (
    <section className="container mx-auto px-4 py-12">
      <h2 className="text-xl md:text-2xl font-extrabold mb-1 text-ink">Loved By Our Customers</h2>
      <p className="text-sm text-muted mb-8">Real photos from real reviews, straight from our shoppers</p>

      {loading ? (
        <div className="flex gap-4 overflow-x-hidden pb-2">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="w-36 sm:w-44 shrink-0 aspect-square rounded-xl bg-gray-100 animate-pulse" />
          ))}
        </div>
      ) : (
        <div className="flex gap-4 overflow-x-auto pb-2 -mx-4 px-4 snap-x snap-mandatory">
          {photos.map((photo) => (
            <Link
              key={photo.photo_id}
              to={`/products/${photo.product_id}`}
              className="group w-36 sm:w-44 shrink-0 snap-start"
            >
              <div className="relative aspect-square rounded-xl overflow-hidden bg-gray-100">
                <img
                  src={getReviewPhotoUrl(photo.photo_id)}
                  alt={`${photo.product_name}, shared by ${photo.reviewer_name}`}
                  loading="lazy"
                  decoding="async"
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                />
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 to-transparent p-2.5 pt-6">
                  <div className="flex items-center gap-1 text-brand-light">
                    {Array.from({ length: photo.rating }).map((_, i) => (
                      <FiStar key={i} size={11} fill="currentColor" />
                    ))}
                  </div>
                  <p className="text-white text-xs font-semibold truncate mt-0.5">{photo.product_name}</p>
                  <div className="flex items-center gap-1 text-[10px] text-gray-200">
                    <span className="truncate">{photo.reviewer_name}</span>
                    {photo.verified_purchase && (
                      <FiCheckCircle size={10} className="text-green-400 shrink-0" title="Verified purchase" />
                    )}
                  </div>
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </section>
  );
};

export default CustomerGallery;

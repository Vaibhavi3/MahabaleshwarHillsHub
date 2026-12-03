import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api, { getImageUrl } from '../api/axiosConfig';

/**
 * Homepage "Gift Sets" rail - admin-curated combo packs of real catalogue
 * products sold together at a real, admin-set total price, inspired by
 * Myntra/Ajio's sock/innerwear combo packs and Nykaa's festive gift sets.
 * Renders nothing until the store owner has actually created at least one
 * non-empty, genuinely-discounted set in the admin dashboard.
 */
const GiftSetsRail = () => {
  const [bundles, setBundles] = useState([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    api
      .getBundles()
      .then((res) => setBundles(res.data))
      .catch(() => setBundles([]))
      .finally(() => setLoaded(true));
  }, []);

  if (!loaded || bundles.length === 0) return null;

  return (
    <section className="container mx-auto px-4 py-12 border-t border-gray-100">
      <h2 className="text-xl md:text-2xl font-extrabold mb-1 text-ink">Gift Sets</h2>
      <p className="text-sm text-muted mb-8">Curated combo packs, bundled at a better price</p>
      <div className="flex gap-4 overflow-x-auto pb-2 -mx-4 px-4 snap-x snap-mandatory scrollbar-hide">
        {bundles.map((bundle) => (
          <Link
            key={bundle.id}
            to={`/gift-sets/${bundle.slug}`}
            className="group relative shrink-0 w-64 sm:w-72 rounded-lg overflow-hidden aspect-[4/3] bg-surface snap-start"
          >
            {bundle.cover_image ? (
              <img
                src={getImageUrl(bundle.cover_image)}
                alt={bundle.title}
                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
              />
            ) : (
              <div className="w-full h-full bg-brand-light/20" />
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-black/10 to-transparent" />
            {bundle.savings_amount > 0 && (
              <span className="absolute top-3 right-3 bg-brand text-white text-xs font-bold px-2.5 py-1 rounded-full">
                Save ₹{Math.round(bundle.savings_amount)}
              </span>
            )}
            <div className="absolute bottom-0 left-0 right-0 p-5">
              <h3 className="text-white text-lg font-extrabold">{bundle.title}</h3>
              <span className="text-white text-xs font-semibold uppercase tracking-wide underline underline-offset-2">
                Shop the Set
              </span>
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
};

export default GiftSetsRail;

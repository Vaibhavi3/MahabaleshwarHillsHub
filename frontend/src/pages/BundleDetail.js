import React, { useEffect, useState } from 'react';
import { useParams, Link, useNavigate, useLocation } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import api, { getImageUrl } from '../api/axiosConfig';
import { addToCart } from '../features/cartSlice';
import { openCartDrawer } from '../features/uiSlice';
import { requireAuth } from '../utils/requireAuth';
import { ProductGridSkeleton } from '../components/ProductCardSkeleton';
import { FiGift } from 'react-icons/fi';
import toast from 'react-hot-toast';

/**
 * A single "Gift Set" combo pack - real catalogue products bundled at a
 * real, admin-set total price, inspired by Myntra/Ajio's sock/innerwear
 * combo packs and Nykaa's festive gift sets. "Add Set to Bag" adds each
 * item at its bundle quantity; the automatic Gift Set discount then
 * applies in the cart/checkout once that full set is present, the same
 * way the Mix & Match multibuy discount already does.
 */
const BundleDetail = () => {
  const { slug } = useParams();
  const [bundle, setBundle] = useState(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [adding, setAdding] = useState(false);
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const location = useLocation();
  const { token } = useSelector((state) => state.auth);

  useEffect(() => {
    setLoading(true);
    setNotFound(false);
    api
      .getBundleBySlug(slug)
      .then((res) => setBundle(res.data))
      .catch((error) => {
        if (error.response?.status === 404) {
          setNotFound(true);
        } else {
          toast.error('Failed to load this gift set');
        }
      })
      .finally(() => setLoading(false));
  }, [slug]);

  if (loading) {
    return (
      <div className="container mx-auto px-4 py-6">
        <ProductGridSkeleton count={4} />
      </div>
    );
  }

  if (notFound || !bundle) {
    return (
      <div className="container mx-auto px-4 py-16 text-center">
        <p className="font-bold text-ink mb-2">Gift set not found</p>
        <p className="text-sm text-muted mb-5">It may have been removed or renamed.</p>
        <Link to="/products" className="btn-primary inline-block">
          Browse All Products
        </Link>
      </div>
    );
  }

  const outOfStock = bundle.items.some((item) => (item.product.stock || 0) < item.quantity);

  const handleAddSet = () => {
    if (!requireAuth(token, navigate, location, 'Please login or register to add this set to your bag')) return;
    bundle.items.forEach((item) => {
      dispatch(
        addToCart({
          id: item.product.id,
          name: item.product.name,
          price: item.product.price,
          mrp: item.product.mrp,
          image_url: item.product.image_url,
          stock: item.product.stock,
          category: item.product.category,
          quantity: item.quantity,
        })
      );
    });
    setAdding(true);
    toast.success(`${bundle.title} added to your bag`);
    dispatch(openCartDrawer());
    setAdding(false);
  };

  return (
    <div>
      <div className="relative bg-ink text-white bg-cover bg-center">
        <div className="absolute inset-0 bg-gradient-to-t from-ink via-ink/70 to-ink/40" />
        <div className="relative container mx-auto px-4 py-14 text-center">
          <p className="uppercase tracking-[0.3em] text-brand-light font-bold text-sm mb-3 flex items-center justify-center gap-2">
            <FiGift /> Gift Set
          </p>
          <h1 className="text-3xl md:text-4xl font-extrabold mb-3">{bundle.title}</h1>
          {bundle.description && (
            <p className="text-sm md:text-base text-gray-200 max-w-2xl mx-auto">{bundle.description}</p>
          )}
        </div>
      </div>

      <div className="container mx-auto px-4 py-8 max-w-3xl">
        <div className="space-y-3 mb-6">
          {bundle.items.map((item) => (
            <Link
              key={item.product.id}
              to={`/products/${item.product.id}`}
              className="flex items-center gap-4 bg-white border border-gray-200 rounded-lg p-3 hover:border-brand"
            >
              <img
                src={getImageUrl(item.product.image_url) || 'https://via.placeholder.com/80'}
                alt={item.product.name}
                className="w-16 h-16 object-contain bg-surface rounded shrink-0"
              />
              <div className="flex-1">
                <p className="font-semibold text-ink text-sm">{item.product.name}</p>
                <p className="text-xs text-muted">Qty {item.quantity}</p>
              </div>
              <p className="font-bold text-ink text-sm">₹{(item.product.price * item.quantity).toFixed(2)}</p>
            </Link>
          ))}
        </div>

        <div className="bg-surface rounded-lg p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-baseline gap-2">
              <span className="text-2xl font-extrabold text-ink">₹{bundle.bundle_price.toFixed(2)}</span>
              {bundle.savings_amount > 0 && (
                <span className="text-sm text-muted line-through">₹{bundle.regular_total.toFixed(2)}</span>
              )}
            </div>
            {bundle.savings_amount > 0 && (
              <p className="text-sm font-bold text-emerald-700 mt-1">
                You save ₹{bundle.savings_amount.toFixed(2)} buying this set
              </p>
            )}
            {outOfStock && (
              <p className="text-sm font-semibold text-red-600 mt-1">
                One or more items in this set are low or out of stock
              </p>
            )}
          </div>
          <button
            onClick={handleAddSet}
            disabled={adding || outOfStock}
            className="btn-primary px-8 py-3 disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap"
          >
            Add Set to Bag
          </button>
        </div>
      </div>
    </div>
  );
};

export default BundleDetail;

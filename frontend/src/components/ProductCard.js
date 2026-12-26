import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import api from '../api/axiosConfig';
import ProductImage from './ProductImage';
import { useDispatch, useSelector } from 'react-redux';
import { addToCart } from '../features/cartSlice';
import { openCartDrawer } from '../features/uiSlice';
import { setWishlistItems, mapWishlistResponse } from '../features/wishlistSlice';
import { addToCompare, removeFromCompare, MAX_COMPARE_ITEMS } from '../features/compareSlice';
import { requireAuth } from '../utils/requireAuth';
import { FiHeart, FiEye } from 'react-icons/fi';
import toast from 'react-hot-toast';
import QuickViewModal from './QuickViewModal';

const BRAND = 'Ancles Home Socks';
const MAX_SWATCHES = 5;

const ProductCard = ({ product, colourCount = 0, variants = [] }) => {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const location = useLocation();
  const { token } = useSelector((state) => state.auth);
  const wishlistItems = useSelector((state) => state.wishlist.items);

  // variants (same parent SKU, including this product itself) lets the
  // grid card swap colours in place, inspired by Myntra/Ajio/Nykaa's
  // in-grid colour chips - a shopper can preview every colour a design
  // comes in without leaving the listing page. Falls back to just this
  // product when the caller doesn't have sibling data (e.g. the home
  // page's bestseller/new-arrival rails), so the card behaves exactly as
  // before there.
  const [active, setActive] = useState(product);
  useEffect(() => {
    setActive(product);
  }, [product]);

  const swatches = variants.length > 1 ? variants.slice(0, MAX_SWATCHES) : [];

  const wishlisted = wishlistItems.some((item) => item.id === active.id);
  const compareItems = useSelector((state) => state.compare.items);
  const inCompare = compareItems.some((item) => item.id === product.id);
  const rating = active.rating || 0;
  const outOfStock = active.stock <= 0;
  const lowStock = !outOfStock && active.stock <= 5;
  const discountPct =
    active.mrp && active.mrp > active.price ? Math.round(((active.mrp - active.price) / active.mrp) * 100) : 0;
  const [quickViewOpen, setQuickViewOpen] = useState(false);

  const handleQuickView = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setQuickViewOpen(true);
  };

  const handleAddToCart = (e) => {
    e.preventDefault();
    if (outOfStock) return;
    if (!requireAuth(token, navigate, location, 'Please login or register to add items to your bag')) return;
    dispatch(
      addToCart({
        id: active.id,
        name: active.name,
        price: active.price,
        mrp: active.mrp,
        image_url: active.image_url,
        stock: active.stock,
        category: active.category,
        quantity: 1,
      })
    );
    dispatch(openCartDrawer());
  };

  const handleCompareToggle = () => {
    if (inCompare) {
      dispatch(removeFromCompare(product.id));
      return;
    }
    if (compareItems.length >= MAX_COMPARE_ITEMS) {
      toast.error(`You can compare up to ${MAX_COMPARE_ITEMS} products at a time`);
      return;
    }
    if (compareItems.length > 0 && compareItems[0].category !== product.category) {
      toast.error('You can only compare products from the same category');
      return;
    }
    dispatch(
      addToCompare({
        id: product.id,
        name: product.name,
        price: product.price,
        image_url: product.image_url,
        category: product.category,
      })
    );
  };

  const handleWishlist = async (e) => {
    e.preventDefault();
    if (!requireAuth(token, navigate, location, 'Please login or register to save items to your wishlist')) return;
    try {
      const response = wishlisted
        ? await api.removeFromWishlistApi(active.id)
        : await api.addToWishlist(active.id);
      dispatch(setWishlistItems(mapWishlistResponse(response.data)));
      toast.success(wishlisted ? 'Removed from wishlist' : 'Added to wishlist');
    } catch (error) {
      toast.error('Could not update wishlist. Please try again.');
    }
  };

  const handleSwatchClick = (e, variant) => {
    e.preventDefault();
    e.stopPropagation();
    setActive(variant);
  };

  return (
    <Link to={`/products/${active.id}`} className="product-card bg-white block group">
      <div className="relative bg-surface overflow-hidden">
        <ProductImage
          src={active.image_url}
          alt={active.name}
          loading="lazy"
          decoding="async"
          placeholder="https://via.placeholder.com/300x400"
          className="w-full h-auto block transition-transform duration-300 group-hover:scale-105"
        />
        <button
          onClick={handleWishlist}
          className="absolute top-2 right-2 w-8 h-8 rounded-full bg-white/90 flex items-center justify-center shadow-sm"
        >
          <FiHeart
            className={wishlisted ? 'text-brand fill-current' : 'text-ink'}
            size={16}
          />
        </button>

        <button
          onClick={handleQuickView}
          aria-label="Quick view"
          className="absolute top-2 left-2 w-8 h-8 rounded-full bg-white/90 flex items-center justify-center shadow-sm opacity-100 lg:opacity-0 lg:group-hover:opacity-100 transition-opacity duration-200"
        >
          <FiEye className="text-ink" size={16} />
        </button>

        {outOfStock && (
          <div className="absolute inset-0 bg-white/70 flex items-center justify-center">
            <span className="bg-ink text-white text-xs font-bold uppercase tracking-wide px-4 py-1.5 rounded-full">
              Out of Stock
            </span>
          </div>
        )}

        {!outOfStock && (
          <div className="product-card-overlay absolute bottom-0 left-0 right-0 opacity-0 transition-opacity duration-200">
            <button
              onClick={handleAddToCart}
              className="w-full bg-ink text-white text-xs font-bold uppercase tracking-wide py-2.5 hover:bg-black transition-colors"
            >
              Add to Bag
            </button>
          </div>
        )}
      </div>

      <div className="pt-3 pb-4 px-0.5">
        <h4 className="font-bold text-sm text-ink truncate">{BRAND}</h4>
        <p className="text-sm text-muted truncate mb-1.5">{active.name}</p>
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-sm font-bold text-ink">₹{active.price}</span>
          {discountPct > 0 && (
            <>
              <span className="text-xs text-muted line-through">₹{active.mrp}</span>
              <span className="text-xs font-bold text-orange-500">({discountPct}% OFF)</span>
            </>
          )}
          {rating > 0 && (
            <span className="flex items-center gap-1 bg-emerald-700 text-white text-[11px] font-bold px-1.5 py-0.5 rounded">
              {rating.toFixed(1)} ★
            </span>
          )}
        </div>

        {swatches.length > 0 ? (
          <div className="flex items-center gap-1.5 mt-2">
            {swatches.map((variant) => (
              <button
                key={variant.id}
                type="button"
                onClick={(e) => handleSwatchClick(e, variant)}
                title={variant.color}
                aria-label={`View in ${variant.color || 'this colour'}`}
                className={`w-6 h-6 rounded-full overflow-hidden border-2 shrink-0 bg-surface ${
                  variant.id === active.id ? 'border-brand ring-1 ring-brand-light' : 'border-gray-200 hover:border-gray-400'
                }`}
              >
                <ProductImage src={variant.image_url} alt={variant.color || ''} loading="lazy" decoding="async" className="w-full h-full object-cover" />
              </button>
            ))}
            {variants.length > MAX_SWATCHES && (
              <span className="text-[11px] text-muted font-semibold">+{variants.length - MAX_SWATCHES}</span>
            )}
          </div>
        ) : (
          colourCount > 1 && <p className="text-xs text-muted mt-1">{colourCount} colours</p>
        )}

        {lowStock && (
          <p className="text-xs font-semibold text-brand mt-1">Only {active.stock} left!</p>
        )}
        <label
          className="flex items-center gap-1.5 mt-1.5 text-xs text-muted cursor-pointer select-none"
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
          }}
        >
          <input
            type="checkbox"
            checked={inCompare}
            onChange={handleCompareToggle}
            className="accent-brand w-3.5 h-3.5"
          />
          Add to Compare
        </label>
      </div>

      {quickViewOpen && (
        <QuickViewModal product={active} onClose={() => setQuickViewOpen(false)} />
      )}
    </Link>
  );
};

export default ProductCard;

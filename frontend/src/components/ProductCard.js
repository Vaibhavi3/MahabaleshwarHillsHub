import React, { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import api, { getImageUrl } from '../api/axiosConfig';
import { useDispatch, useSelector } from 'react-redux';
import { addToCart } from '../features/cartSlice';
import { openCartDrawer } from '../features/uiSlice';
import { setWishlistItems, mapWishlistResponse } from '../features/wishlistSlice';
import { addToCompare, removeFromCompare, MAX_COMPARE_ITEMS } from '../features/compareSlice';
import { requireAuth } from '../utils/requireAuth';
import { FiHeart, FiEye } from 'react-icons/fi';
import toast from 'react-hot-toast';
import QuickViewModal from './QuickViewModal';
import { bestSaleForProduct, salePrice } from '../utils/sales';

const BRAND = 'Ancles Home Socks';

const ProductCard = ({ product, colourCount = 0 }) => {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const location = useLocation();
  const { token } = useSelector((state) => state.auth);
  const wishlistItems = useSelector((state) => state.wishlist.items);
  const activeSales = useSelector((state) => state.sales.activeSales);
  const wishlisted = wishlistItems.some((item) => item.id === product.id);
  const compareItems = useSelector((state) => state.compare.items);
  const inCompare = compareItems.some((item) => item.id === product.id);
  const rating = product.rating || 0;
  const outOfStock = product.stock <= 0;
  const lowStock = !outOfStock && product.stock <= 5;
  const sale = bestSaleForProduct(activeSales, product);
  const effectivePrice = sale ? salePrice(product, sale) : product.price;
  // A live Sale (admin-scheduled, no code needed) takes priority over the
  // regular MRP strikethrough - showing both would double up on the same
  // badge slot, so the deeper, time-boxed discount wins while it's live.
  const strikePrice = sale ? product.price : product.mrp && product.mrp > product.price ? product.mrp : null;
  const discountPct = strikePrice ? Math.round(((strikePrice - effectivePrice) / strikePrice) * 100) : 0;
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
        id: product.id,
        name: product.name,
        price: effectivePrice,
        mrp: product.mrp,
        image_url: product.image_url,
        stock: product.stock,
        category: product.category,
        subcategory: product.subcategory,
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
        ? await api.removeFromWishlistApi(product.id)
        : await api.addToWishlist(product.id);
      dispatch(setWishlistItems(mapWishlistResponse(response.data)));
      toast.success(wishlisted ? 'Removed from wishlist' : 'Added to wishlist');
    } catch (error) {
      toast.error('Could not update wishlist. Please try again.');
    }
  };

  return (
    <Link to={`/products/${product.id}`} className="product-card bg-white block group">
      <div className="relative bg-surface overflow-hidden">
        <img
          src={getImageUrl(product.image_url) || 'https://via.placeholder.com/300x400'}
          alt={product.name}
          loading="lazy"
          decoding="async"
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
        <p className="text-sm text-muted truncate mb-1.5">{product.name}</p>
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-sm font-bold text-ink">₹{effectivePrice}</span>
          {discountPct > 0 && (
            <>
              <span className="text-xs text-muted line-through">₹{strikePrice}</span>
              <span className="text-xs font-bold text-orange-500">({discountPct}% OFF)</span>
            </>
          )}
          {sale && (
            <span className="text-[10px] font-bold uppercase bg-brand text-white px-1.5 py-0.5 rounded">Sale</span>
          )}
          {rating > 0 && (
            <span className="flex items-center gap-1 bg-emerald-700 text-white text-[11px] font-bold px-1.5 py-0.5 rounded">
              {rating.toFixed(1)} ★
            </span>
          )}
        </div>
        {colourCount > 1 && <p className="text-xs text-muted mt-1">{colourCount} colours</p>}
        {lowStock && (
          <p className="text-xs font-semibold text-brand mt-1">Only {product.stock} left!</p>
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
        <QuickViewModal product={product} onClose={() => setQuickViewOpen(false)} />
      )}
    </Link>
  );
};

export default ProductCard;

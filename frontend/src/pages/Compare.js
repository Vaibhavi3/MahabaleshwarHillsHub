import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import api, { getImageUrl } from '../api/axiosConfig';
import { addToCart } from '../features/cartSlice';
import { openCartDrawer } from '../features/uiSlice';
import { removeFromCompare, clearCompare } from '../features/compareSlice';
import { requireAuth } from '../utils/requireAuth';
import { FiX, FiArrowLeft } from 'react-icons/fi';
import toast from 'react-hot-toast';

const CATEGORY_LABELS = {
  socks: 'Home Socks',
  slidders: 'Home Slidders',
  bags: 'Handmade Bags',
};

// Side-by-side comparison table, inspired by Flipkart's "Add to Compare"
// checkbox (checked - Myntra/Nykaa/Ajio don't appear to have an
// equivalent). Always shows numbers freshly fetched from the API
// (see /products/compare), never whatever the grid had cached when a
// shopper picked these items.
const Compare = () => {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const location = useLocation();
  const { token } = useSelector((state) => state.auth);
  const compareIds = useSelector((state) => state.compare.items.map((item) => item.id));
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (compareIds.length < 2) {
      setLoading(false);
      return;
    }
    setLoading(true);
    api
      .compareProducts(compareIds)
      .then((response) => {
        setProducts(response.data);
        setError(null);
      })
      .catch((err) => {
        setError(err.response?.data?.detail || 'Could not load these products for comparison');
      })
      .finally(() => setLoading(false));
  }, [compareIds]);

  const handleRemove = (id) => dispatch(removeFromCompare(id));

  const handleAddToCart = (product) => {
    if (product.stock <= 0) return;
    if (!requireAuth(token, navigate, location, 'Please login or register to add items to your bag')) return;
    dispatch(
      addToCart({
        id: product.id,
        name: product.name,
        price: product.price,
        mrp: product.mrp,
        image_url: product.image_url,
        stock: product.stock,
        category: product.category,
        quantity: 1,
      })
    );
    dispatch(openCartDrawer());
    toast.success('Added to bag');
  };

  const rows = [
    { label: 'Price', render: (p) => `₹${p.price}` },
    {
      label: 'MRP',
      render: (p) => (p.mrp && p.mrp > p.price ? <span className="line-through text-muted">₹{p.mrp}</span> : '—'),
    },
    { label: 'Rating', render: (p) => (p.rating > 0 ? `${p.rating.toFixed(1)} ★` : 'No ratings yet') },
    { label: 'Colour', render: (p) => p.color || '—' },
    { label: 'Material', render: (p) => p.material || '—' },
    { label: 'Subcategory', render: (p) => p.subcategory || '—' },
    {
      label: 'Availability',
      render: (p) => (p.stock > 0 ? (p.stock <= 5 ? `Only ${p.stock} left` : 'In stock') : 'Out of stock'),
    },
  ];

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 pb-28">
      <button
        onClick={() => navigate(-1)}
        className="flex items-center gap-1.5 text-sm font-semibold text-muted hover:text-ink mb-4"
      >
        <FiArrowLeft size={16} /> Back
      </button>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-extrabold text-ink">Compare Products</h1>
        {products.length > 0 && (
          <button
            onClick={() => dispatch(clearCompare())}
            className="text-xs font-semibold text-muted uppercase hover:text-ink"
          >
            Clear all
          </button>
        )}
      </div>

      {compareIds.length < 2 ? (
        <div className="text-center py-20">
          <p className="text-ink font-bold mb-2">Pick at least 2 products to compare</p>
          <p className="text-sm text-muted mb-6">
            Tick "Add to Compare" on any two products from the same category, then come back here.
          </p>
          <Link to="/products" className="inline-block bg-brand text-white font-bold text-sm uppercase px-6 py-3 rounded-full">
            Browse Products
          </Link>
        </div>
      ) : loading ? (
        <div className="flex justify-center py-20">
          <div className="w-8 h-8 border-2 border-brand border-t-transparent rounded-full animate-spin" />
        </div>
      ) : error ? (
        <div className="text-center py-20">
          <p className="text-ink font-bold mb-2">{error}</p>
          <button
            onClick={() => dispatch(clearCompare())}
            className="text-sm font-semibold text-brand hover:underline"
          >
            Clear compare list and start over
          </button>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full border-collapse min-w-[600px]">
            <thead>
              <tr>
                <th className="w-32" />
                {products.map((p) => (
                  <th key={p.id} className="p-3 align-top text-left border-b border-gray-200 min-w-[180px]">
                    <div className="relative bg-surface rounded w-full h-32 flex items-center justify-center overflow-hidden mb-2">
                      <img
                        src={getImageUrl(p.image_url, 480) || 'https://via.placeholder.com/200'}
                        alt={p.name}
                        className="max-w-full max-h-full object-contain"
                      />
                      <button
                        onClick={() => handleRemove(p.id)}
                        aria-label={`Remove ${p.name}`}
                        className="absolute top-1 right-1 w-6 h-6 rounded-full bg-white/90 flex items-center justify-center shadow-sm"
                      >
                        <FiX size={14} className="text-ink" />
                      </button>
                    </div>
                    <Link to={`/products/${p.id}`} className="text-sm font-bold text-ink hover:text-brand leading-snug block">
                      {p.name}
                    </Link>
                    <p className="text-xs text-muted">{CATEGORY_LABELS[p.category] || p.category}</p>
                    <button
                      onClick={() => handleAddToCart(p)}
                      disabled={p.stock <= 0}
                      className="mt-2 w-full bg-ink text-white text-xs font-bold uppercase tracking-wide py-2 rounded disabled:opacity-40"
                    >
                      {p.stock <= 0 ? 'Out of Stock' : 'Add to Bag'}
                    </button>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.label} className="border-b border-gray-100">
                  <td className="p-3 text-xs font-bold text-muted uppercase align-top">{row.label}</td>
                  {products.map((p) => (
                    <td key={p.id} className="p-3 text-sm text-ink align-top">
                      {row.render(p)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};

export default Compare;

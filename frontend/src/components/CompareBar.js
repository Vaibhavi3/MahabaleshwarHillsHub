import React from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { removeFromCompare, clearCompare } from '../features/compareSlice';
import { getImageUrl } from '../api/axiosConfig';
import { FiX } from 'react-icons/fi';

// A sticky tray that collects "Add to Compare" picks from the grid,
// inspired by Flipkart's own compare tray - it stays out of the way until
// a shopper has picked at least one item, and only lets them go to the
// comparison table once there are two to actually compare.
const CompareBar = () => {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const location = useLocation();
  const items = useSelector((state) => state.compare.items);

  if (items.length === 0) return null;

  // The product detail page already has its own mobile-only sticky
  // add-to-cart bar in this same bottom-0 spot - don't stack on top of it.
  const onMobilePDP = /^\/products\/[^/]+$/.test(location.pathname);

  return (
    <div
      className={`fixed bottom-0 left-0 right-0 z-40 bg-white border-t border-gray-200 shadow-[0_-2px_12px_rgba(0,0,0,0.08)] ${
        onMobilePDP ? 'hidden md:block' : ''
      }`}
    >
      <div className="max-w-6xl mx-auto px-3 sm:px-6 py-2.5 flex items-center gap-3">
        <div className="flex items-center gap-2 overflow-x-auto flex-1">
          {items.map((item) => (
            <div
              key={item.id}
              className="relative shrink-0 w-12 h-12 bg-surface rounded border border-gray-200 overflow-hidden"
            >
              <img
                src={getImageUrl(item.image_url, 160) || 'https://via.placeholder.com/100'}
                alt={item.name}
                className="w-full h-full object-contain"
              />
              <button
                onClick={() => dispatch(removeFromCompare(item.id))}
                aria-label={`Remove ${item.name} from compare`}
                className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-ink text-white flex items-center justify-center"
              >
                <FiX size={10} />
              </button>
            </div>
          ))}
        </div>
        <button
          onClick={() => dispatch(clearCompare())}
          className="text-xs font-semibold text-muted uppercase shrink-0 hover:text-ink"
        >
          Clear
        </button>
        <button
          onClick={() => navigate('/compare')}
          disabled={items.length < 2}
          className="shrink-0 bg-brand text-white text-xs font-bold uppercase tracking-wide px-4 py-2 rounded-full disabled:opacity-40"
        >
          Compare ({items.length})
        </button>
      </div>
    </div>
  );
};

export default CompareBar;

import React, { useEffect, useState } from 'react';
import { useSelector } from 'react-redux';
import api from '../api/axiosConfig';
import ProductCard from './ProductCard';

// Resurfaces the Style Finder quiz result on later visits, the same way
// Myntra's My Stylist/Maya and Nykaa's Muse remember what a shopper
// picked instead of asking again every time. Only renders for a
// signed-in shopper who finished the quiz and chose a real vibe (never
// "surprise me") - everyone else sees nothing, never a guess.
const MyStyleRail = () => {
  const { token } = useSelector((state) => state.auth);
  const [vibeLabel, setVibeLabel] = useState(null);
  const [products, setProducts] = useState([]);

  useEffect(() => {
    if (!token) {
      setProducts([]);
      return;
    }
    api
      .getMyStyle(8)
      .then(({ data }) => {
        setVibeLabel(data.vibe_label || null);
        setProducts(data.products || []);
      })
      .catch(() => setProducts([]));
  }, [token]);

  if (products.length === 0) return null;

  return (
    <section className="container mx-auto px-4 py-12 border-t border-gray-100">
      <h2 className="text-xl md:text-2xl font-extrabold mb-1 text-ink">More In Your Style</h2>
      <p className="text-sm text-muted mb-8">Based on the vibe you picked in Style Finder: {vibeLabel}</p>
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-x-4 gap-y-8 items-start">
        {products.map((product) => (
          <ProductCard key={product.id} product={product} />
        ))}
      </div>
    </section>
  );
};

export default MyStyleRail;

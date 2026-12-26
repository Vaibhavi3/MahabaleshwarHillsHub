import React, { useEffect, lazy, Suspense } from 'react';
import { Routes, Route } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import api from './api/axiosConfig';
import { logout, setUser } from './features/authSlice';
import { setWishlistItems, clearWishlist, mapWishlistResponse } from './features/wishlistSlice';
import { setSavedForLaterItems, clearSavedForLater, mapSavedForLaterResponse } from './features/savedForLaterSlice';
import { setCartItems, clearCart, mapCartResponse } from './features/cartSlice';
import { setActiveSales } from './features/salesSlice';
import Header from './components/Header';
import Footer from './components/Footer';
import CartDrawer from './components/CartDrawer';
import SupportChatWidget from './components/SupportChatWidget';
import CompareBar from './components/CompareBar';
// Home is the landing page almost every visit starts on, so it stays in
// the main bundle. Everything else is split into its own chunk and only
// downloaded once a shopper actually navigates there - the homepage (and
// its product grid) no longer has to wait on the admin dashboard's or
// CRM's code to finish downloading and parsing first.
import Home from './pages/Home';
import ProtectedRoute from './components/ProtectedRoute';

const Products = lazy(() => import('./pages/Products'));
const ProductDetail = lazy(() => import('./pages/ProductDetail'));
const CollectionDetail = lazy(() => import('./pages/CollectionDetail'));
const Cart = lazy(() => import('./pages/Cart'));
const Compare = lazy(() => import('./pages/Compare'));
const Wishlist = lazy(() => import('./pages/Wishlist'));
const SharedWishlist = lazy(() => import('./pages/SharedWishlist'));
const Checkout = lazy(() => import('./pages/Checkout'));
const Orders = lazy(() => import('./pages/Orders'));
const Account = lazy(() => import('./pages/Account'));
const Addresses = lazy(() => import('./pages/Addresses'));
const Rewards = lazy(() => import('./pages/Rewards'));
const GiftCards = lazy(() => import('./pages/GiftCards'));
const Help = lazy(() => import('./pages/Help'));
const TrackOrder = lazy(() => import('./pages/TrackOrder'));
const Auth = lazy(() => import('./pages/Auth'));
const AdminDashboard = lazy(() => import('./pages/AdminDashboard'));
const CRM = lazy(() => import('./pages/CRM'));
const NotFound = lazy(() => import('./pages/NotFound'));

const RouteFallback = () => (
  <div className="flex justify-center py-24">
    <div className="w-8 h-8 border-2 border-brand border-t-transparent rounded-full animate-spin" />
  </div>
);

function App() {
  const dispatch = useDispatch();
  const { token, user } = useSelector((state) => state.auth);
  const wishlistItems = useSelector((state) => state.wishlist.items);
  const cartItems = useSelector((state) => state.cart.items);

  useEffect(() => {
    // Public and unrelated to login - fetched once here so every product
    // card/detail page/checkout can read the same list from Redux instead
    // of each one calling the API itself.
    api.getActiveSales()
      .then((response) => dispatch(setActiveSales(response.data)))
      .catch(() => {});
  }, [dispatch]);

  useEffect(() => {
    if (!token || user) return;
    api.getCurrentUser()
      .then((response) => dispatch(setUser({ user: response.data, token })))
      .catch(() => {
        dispatch(logout());
        dispatch(clearWishlist());
        dispatch(clearSavedForLater());
        dispatch(clearCart());
      });
  }, [dispatch, token, user]);

  useEffect(() => {
    if (!token) return;
    // Right after login (or on app load with a saved session), pull the
    // account's wishlist and fold in anything saved to this browser's
    // local storage before login - so a shopper's pre-login picks aren't
    // lost, and from then on the wishlist follows their account.
    const localIds = wishlistItems.map((item) => item.id);
    api.syncWishlist(localIds)
      .then((response) => dispatch(setWishlistItems(mapWishlistResponse(response.data))))
      .catch(() => {});
    // "Saved for Later" bag items are account-only (added via the Cart
    // page, which already requires login), so there's no guest-local list
    // to merge here - just pull the account's current list.
    api.getSavedForLater()
      .then((response) => dispatch(setSavedForLaterItems(mapSavedForLaterResponse(response.data))))
      .catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  useEffect(() => {
    if (!token) return;
    // Same idea for the bag: merge whatever this browser had locally into
    // the account's cart and replace the local copy with the merged,
    // account-backed result, so the bag follows the shopper across
    // devices instead of staying stuck in one browser's local storage.
    const localItems = cartItems.map((item) => ({ product_id: item.id, quantity: item.quantity }));
    api.syncCart(localItems)
      .then((response) => dispatch(setCartItems(mapCartResponse(response.data.items))))
      .catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  return (
    <div className="flex flex-col min-h-screen">
      <Header />
      <main className="flex-grow">
        <Suspense fallback={<RouteFallback />}>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/products" element={<Products />} />
          <Route path="/products/:id" element={<ProductDetail />} />
          <Route path="/collections/:slug" element={<CollectionDetail />} />
          <Route path="/cart" element={<Cart />} />
          <Route path="/compare" element={<Compare />} />
          <Route path="/wishlist" element={<Wishlist />} />
          <Route path="/wishlist/shared/:token" element={<SharedWishlist />} />
          <Route path="/gift-cards" element={<GiftCards />} />
          <Route path="/help" element={<Help />} />
          <Route path="/track-order" element={<TrackOrder />} />
          <Route path="/auth" element={<Auth />} />
          {/* Not behind ProtectedRoute: a guest with items in the bag lands on this
              page directly, and Checkout itself shows an inline "Login" step first
              (mobile OTP, no page redirect) instead of bouncing them to /auth and
              losing the checkout flow - matching how Myntra/Ajio/Nykaa gate order
              placement with a login step inside checkout rather than a separate page. */}
          <Route path="/checkout" element={<Checkout />} />
          <Route
            path="/orders"
            element={
              <ProtectedRoute>
                <Orders />
              </ProtectedRoute>
            }
          />
          <Route
            path="/account"
            element={
              <ProtectedRoute>
                <Account />
              </ProtectedRoute>
            }
          />
          <Route
            path="/addresses"
            element={
              <ProtectedRoute>
                <Addresses />
              </ProtectedRoute>
            }
          />
          <Route
            path="/rewards"
            element={
              <ProtectedRoute>
                <Rewards />
              </ProtectedRoute>
            }
          />
          <Route
            path="/crm"
            element={
              <ProtectedRoute>
                <CRM />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin"
            element={
              <ProtectedRoute>
                <AdminDashboard />
              </ProtectedRoute>
            }
          />
          <Route path="*" element={<NotFound />} />
        </Routes>
        </Suspense>
      </main>
      <Footer />
      <CartDrawer />
      <SupportChatWidget />
      <CompareBar />
    </div>
  );
}

export default App;

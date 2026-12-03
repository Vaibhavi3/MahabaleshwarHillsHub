import React, { useEffect } from 'react';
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
import Home from './pages/Home';
import Products from './pages/Products';
import ProductDetail from './pages/ProductDetail';
import CollectionDetail from './pages/CollectionDetail';
import Cart from './pages/Cart';
import Wishlist from './pages/Wishlist';
import SharedWishlist from './pages/SharedWishlist';
import Checkout from './pages/Checkout';
import Orders from './pages/Orders';
import Account from './pages/Account';
import Addresses from './pages/Addresses';
import Rewards from './pages/Rewards';
import GiftCards from './pages/GiftCards';
import Help from './pages/Help';
import TrackOrder from './pages/TrackOrder';
import Auth from './pages/Auth';
import AdminDashboard from './pages/AdminDashboard';
import CRM from './pages/CRM';
import NotFound from './pages/NotFound';
import ProtectedRoute from './components/ProtectedRoute';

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
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/products" element={<Products />} />
          <Route path="/products/:id" element={<ProductDetail />} />
          <Route path="/collections/:slug" element={<CollectionDetail />} />
          <Route path="/cart" element={<Cart />} />
          <Route path="/wishlist" element={<Wishlist />} />
          <Route path="/wishlist/shared/:token" element={<SharedWishlist />} />
          <Route path="/gift-cards" element={<GiftCards />} />
          <Route path="/help" element={<Help />} />
          <Route path="/track-order" element={<TrackOrder />} />
          <Route path="/auth" element={<Auth />} />
          <Route
            path="/checkout"
            element={
              <ProtectedRoute>
                <Checkout />
              </ProtectedRoute>
            }
          />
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
      </main>
      <Footer />
      <CartDrawer />
      <SupportChatWidget />
    </div>
  );
}

export default App;

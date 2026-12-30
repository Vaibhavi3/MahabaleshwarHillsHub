import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useSelector, useDispatch } from 'react-redux';
import { FiShoppingBag, FiMenu, FiX, FiLogOut, FiHeart, FiUser, FiPackage, FiMapPin, FiAward } from 'react-icons/fi';
import { logout } from '../features/authSlice';
import { clearWishlist } from '../features/wishlistSlice';
import { clearSavedForLater } from '../features/savedForLaterSlice';
import { clearCart } from '../features/cartSlice';
import { SOCK_SUBCATEGORIES } from '../constants/sockSubcategories';
import SearchBox from './SearchBox';
import MegaMenu from './MegaMenu';
import NotificationBell from './NotificationBell';
import SaleBanner from './SaleBanner';
import api from '../api/axiosConfig';

const NAV_LINKS = [
  { to: '/products?category=socks', label: 'Home Socks', categorySlug: 'socks', subcategories: SOCK_SUBCATEGORIES },
  { to: '/products?category=slidders', label: 'Home Slidders', categorySlug: 'slidders' },
  { to: '/products?category=bags', label: 'Handmade Bags', categorySlug: 'bags' },
  { to: '/products', label: 'New Arrivals' },
  { to: '/gift-cards', label: 'Gift Cards' },
];

const Header = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [menu, setMenu] = useState(null);
  const [menuStatus, setMenuStatus] = useState('loading');
  const { user } = useSelector((state) => state.auth);
  const { items } = useSelector((state) => state.cart);
  const { items: wishlistItems } = useSelector((state) => state.wishlist);
  const dispatch = useDispatch();

  useEffect(() => {
    api
      .getCategoryMenu()
      .then((res) => {
        setMenu(res.data.categories);
        setMenuStatus('ready');
      })
      .catch(() => setMenuStatus('error'));
  }, []);

  const handleLogout = () => {
    dispatch(logout());
    dispatch(clearWishlist());
    dispatch(clearSavedForLater());
    // So the next person to sign in on this browser/device doesn't see
    // this account's bag - it gets pulled fresh from their own account
    // (merged with anything local) right after they log in.
    dispatch(clearCart());
  };

  return (
    <header className="bg-white sticky top-0 z-50 border-b border-gray-200">
      <SaleBanner />
      <div className="container mx-auto px-4">
        <div className="flex items-center gap-8 py-3">
          <Link to="/" className="flex flex-col items-start leading-none shrink-0">
            <span className="text-2xl md:text-3xl font-extrabold tracking-tight gradient-text">
              MAHABALESHWAR
            </span>
            <span className="text-[10px] md:text-xs font-semibold uppercase tracking-[0.2em] text-muted">
              Hills Hub
            </span>
          </Link>

          <nav className="hidden lg:flex items-center gap-6 shrink-0">
            {NAV_LINKS.map((link) =>
              link.categorySlug ? (
                <div key={link.label} className="relative group py-3 -my-3">
                  <Link to={link.to} className="nav-link whitespace-nowrap">
                    {link.label}
                  </Link>
                  <MegaMenu
                    categorySlug={link.categorySlug}
                    categoryLabel={link.label}
                    categoryTo={link.to}
                    subcategories={link.subcategories}
                    menu={menu}
                    status={menuStatus}
                  />
                </div>
              ) : (
                <Link key={link.label} to={link.to} className="nav-link whitespace-nowrap">
                  {link.label}
                </Link>
              )
            )}
          </nav>

          <SearchBox className="hidden md:flex flex-1 max-w-xl" />

          <div className="flex items-center gap-5 ml-auto shrink-0">
            {user ? (
              <div className="hidden sm:flex items-center gap-4">
                <Link to="/account" className="flex flex-col items-center text-ink hover:text-brand transition-colors">
                  <FiUser className="text-xl" />
                  <span className="text-[11px] font-semibold uppercase mt-0.5">{user.username}</span>
                </Link>
                <button
                  onClick={handleLogout}
                  className="flex flex-col items-center text-ink hover:text-brand transition-colors"
                >
                  <FiLogOut className="text-xl" />
                  <span className="text-[11px] font-semibold uppercase mt-0.5">Logout</span>
                </button>
              </div>
            ) : (
              <Link to="/auth" className="hidden sm:flex flex-col items-center text-ink hover:text-brand transition-colors">
                <FiUser className="text-xl" />
                <span className="text-[11px] font-semibold uppercase mt-0.5">Login</span>
              </Link>
            )}

            <Link to="/orders" className="hidden sm:flex flex-col items-center text-ink hover:text-brand transition-colors">
              <FiPackage className="text-xl" />
              <span className="text-[11px] font-semibold uppercase mt-0.5">Orders</span>
            </Link>

            {user && (
              <Link to="/addresses" className="hidden sm:flex flex-col items-center text-ink hover:text-brand transition-colors">
                <FiMapPin className="text-xl" />
                <span className="text-[11px] font-semibold uppercase mt-0.5">Address</span>
              </Link>
            )}

            {user && (
              <Link to="/rewards" className="hidden sm:flex flex-col items-center text-ink hover:text-brand transition-colors">
                <FiAward className="text-xl" />
                <span className="text-[11px] font-semibold uppercase mt-0.5">Rewards</span>
              </Link>
            )}

            {user && <NotificationBell />}

            <Link to="/wishlist" className="relative flex flex-col items-center text-ink hover:text-brand transition-colors">
              <FiHeart className="text-xl" />
              {wishlistItems.length > 0 && (
                <span className="absolute -top-1.5 -right-2.5 bg-brand text-white rounded-full w-4 h-4 flex items-center justify-center text-[10px] font-bold">
                  {wishlistItems.length}
                </span>
              )}
              <span className="text-[11px] font-semibold uppercase mt-0.5">Wishlist</span>
            </Link>

            <Link to="/cart" className="relative flex flex-col items-center text-ink hover:text-brand transition-colors">
              <FiShoppingBag className="text-xl" />
              {items.length > 0 && (
                <span className="absolute -top-1.5 -right-2.5 bg-brand text-white rounded-full w-4 h-4 flex items-center justify-center text-[10px] font-bold">
                  {items.length}
                </span>
              )}
              <span className="text-[11px] font-semibold uppercase mt-0.5">Bag</span>
            </Link>

            <button
              className="lg:hidden text-2xl text-ink"
              onClick={() => setIsOpen(!isOpen)}
            >
              {isOpen ? <FiX /> : <FiMenu />}
            </button>
          </div>
        </div>

        <SearchBox className="md:hidden pb-3" />
      </div>

      {isOpen && (
        <div className="lg:hidden bg-white border-t border-gray-200">
          <div className="container mx-auto px-4 py-4 flex flex-col gap-4">
            {NAV_LINKS.map((link) => (
              <div key={link.label}>
                <Link to={link.to} className="nav-link" onClick={() => setIsOpen(false)}>
                  {link.label}
                </Link>
                {link.subcategories && (
                  <div className="flex flex-col gap-2 pl-4 mt-2">
                    {link.subcategories.map((sub) => {
                      const subCount = menu?.[link.categorySlug]?.subcategories?.[sub.slug]?.product_count || 0;
                      return (
                        <Link
                          key={sub.slug}
                          to={`/products?category=socks&subcategory=${sub.slug}`}
                          className="text-sm text-muted hover:text-brand flex items-center justify-between"
                          onClick={() => setIsOpen(false)}
                        >
                          <span>{sub.label}</span>
                          {menuStatus === 'ready' && (
                            <span className="text-xs">{subCount > 0 ? subCount : 'Soon'}</span>
                          )}
                        </Link>
                      );
                    })}
                  </div>
                )}
              </div>
            ))}
            <div className="border-t border-gray-200 pt-4 flex flex-col gap-3">
              {user ? (
                <>
                  <p className="text-sm text-muted">
                    Signed in as <span className="font-semibold text-ink">{user.username}</span>
                  </p>
                  <Link to="/account" className="nav-link" onClick={() => setIsOpen(false)}>
                    My Account
                  </Link>
                  <Link to="/orders" className="nav-link" onClick={() => setIsOpen(false)}>
                    Orders
                  </Link>
                  <Link to="/addresses" className="nav-link" onClick={() => setIsOpen(false)}>
                    Addresses
                  </Link>
                  <Link to="/rewards" className="nav-link" onClick={() => setIsOpen(false)}>
                    Hills Rewards
                  </Link>
                  <button
                    onClick={() => {
                      handleLogout();
                      setIsOpen(false);
                    }}
                    className="flex items-center gap-2 text-sm font-semibold uppercase text-ink hover:text-brand w-fit"
                  >
                    <FiLogOut />
                    Logout
                  </button>
                </>
              ) : (
                <Link
                  to="/auth"
                  className="flex items-center gap-2 text-sm font-semibold uppercase text-ink hover:text-brand w-fit"
                  onClick={() => setIsOpen(false)}
                >
                  <FiUser />
                  Login / Register
                </Link>
              )}
            </div>
          </div>
        </div>
      )}
    </header>
  );
};

export default Header;

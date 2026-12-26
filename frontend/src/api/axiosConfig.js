import axios from 'axios';
import store from '../store';
import { logout } from '../features/authSlice';
import { clearWishlist } from '../features/wishlistSlice';
import { clearSavedForLater } from '../features/savedForLaterSlice';
import { clearCart } from '../features/cartSlice';

const API_URL = process.env.REACT_APP_API_URL || 'http://localhost:8000/api';
const ASSET_BASE_URL = API_URL.replace(/\/api\/?$/, '');

// Product image_url values from the API are backend-relative paths
// (e.g. /static/products/...) - resolve them against the backend origin,
// not whatever origin the frontend happens to be served from.
export const getImageUrl = (path) => {
  if (!path) return null;
  if (/^https?:\/\//.test(path)) return path;
  return `${ASSET_BASE_URL}${path}`;
};

// Review photos are served from the API, not /static - build the URL from
// the photo id the review response gives us.
export const getReviewPhotoUrl = (photoId) => `${API_URL}/reviews/photos/${photoId}`;

// The Render free-tier backend spins down after 15 minutes idle and pays a
// ~50s cold-boot penalty on the next request (see .github/workflows/
// keep-backend-warm.yml - that keep-alive ping is only a best-effort
// mitigation, since GitHub Actions schedules themselves aren't guaranteed to
// fire on time). Without a per-attempt timeout + retry, a cold GET either
// hangs the page indefinitely or fails outright and leaves the shopper
// stuck looking at a skeleton with no way forward but a manual refresh.
const COLD_START_TIMEOUT_MS = 15000;
const COLD_START_MAX_RETRIES = 3;
const RETRYABLE_STATUS = [502, 503, 504];

const client = axios.create({ baseURL: API_URL, timeout: COLD_START_TIMEOUT_MS });

client.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

client.interceptors.response.use(
  (response) => response,
  async (error) => {
    const config = error.config;
    // Only retry safe, idempotent reads - never a POST/PUT/DELETE, which
    // could otherwise double-submit an order, payment or review.
    const isRetryableGet =
      config &&
      (config.method || 'get').toLowerCase() === 'get' &&
      (!error.response || RETRYABLE_STATUS.includes(error.response.status) || error.code === 'ECONNABORTED');

    if (isRetryableGet) {
      config.__coldStartRetryCount = (config.__coldStartRetryCount || 0) + 1;
      if (config.__coldStartRetryCount <= COLD_START_MAX_RETRIES) {
        await new Promise((resolve) => setTimeout(resolve, config.__coldStartRetryCount * 3000));
        return client(config);
      }
    }

    if (error.response?.status === 401) {
      store.dispatch(logout());
      store.dispatch(clearWishlist());
      store.dispatch(clearSavedForLater());
      store.dispatch(clearCart());
    }
    return Promise.reject(error);
  }
);

export const api = {
  // Products
  getProducts: (skip = 0, limit = 10, category = null, subcategory = null, group = false) => {
    return client.get('/products', { params: { skip, limit, category, subcategory, group: group || undefined } });
  },
  getProductsCount: (category = null, subcategory = null, group = false) => {
    return client.get('/products/count', { params: { category, subcategory, group: group || undefined } });
  },
  // Paginated, server-filtered Products grid - only ever downloads one page
  // of results, instead of the whole catalogue filtered in the browser.
  browseProducts: ({ category, subcategory, priceBuckets, colors, sort, skip = 0, limit = 24 } = {}) => {
    return client.get('/products/browse', {
      params: {
        category: category || undefined,
        subcategory: subcategory || undefined,
        price_buckets: priceBuckets?.length ? priceBuckets.join(',') : undefined,
        colors: colors?.length ? colors.join(',') : undefined,
        sort: sort || undefined,
        skip,
        limit,
      },
    });
  },
  getProductFacets: (category = null, subcategory = null) => {
    return client.get('/products/facets', { params: { category: category || undefined, subcategory: subcategory || undefined } });
  },
  getBestsellers: (limit = 8, category = null) => {
    return client.get('/products/bestsellers', { params: { limit, category } });
  },
  getProductPopularity: (id) => {
    return client.get(`/products/${id}/popularity`);
  },
  getProductById: (id) => {
    return client.get(`/products/${id}`);
  },
  searchProducts: (query) => {
    return client.get('/products/search', { params: { q: query } });
  },
  logSearchQuery: (term) => {
    return client.post('/search/log', { term });
  },
  getTrendingSearches: (limit = 8) => {
    return client.get('/search/trending', { params: { limit } });
  },
  getCategories: () => {
    return client.get('/categories');
  },
  styleFinder: (params) => {
    return client.get('/products/style-finder', { params });
  },
  getMyStyle: (limit = 8) => {
    return client.get('/products/my-style', { params: { limit } });
  },
  getCategoryMenu: () => {
    return client.get('/categories/menu');
  },
  lookupPincode: (code) => {
    return client.get(`/pincode/${code}`);
  },
  getProductVariants: (id) => {
    return client.get(`/products/${id}/variants`);
  },
  getMyUsualSize: (id) => {
    return client.get(`/products/${id}/my-usual-size`);
  },
  getSimilarProducts: (id, limit = 8) => {
    return client.get(`/products/${id}/similar`, { params: { limit } });
  },
  getFrequentlyBoughtTogether: (id, limit = 4) => {
    return client.get(`/products/${id}/frequently-bought-together`, { params: { limit } });
  },
  getCompleteTheLook: (id, limit = 6) => {
    return client.get(`/products/${id}/complete-the-look`, { params: { limit } });
  },
  compareProducts: (ids) => {
    return client.get('/products/compare', { params: { ids: ids.join(',') } });
  },
  createProduct: (product) => {
    return client.post('/products', product);
  },
  updateProduct: (id, product) => {
    return client.put(`/products/${id}`, product);
  },
  deleteProduct: (id) => {
    return client.delete(`/products/${id}`);
  },

  // Auth
  register: (userData) => {
    return client.post('/auth/register', userData);
  },
  login: (credentials) => {
    return client.post('/auth/login', credentials);
  },
  phoneVerify: (idToken) => {
    return client.post('/auth/phone/verify', { id_token: idToken });
  },
  phoneRegister: (payload) => {
    return client.post('/auth/phone/register', payload);
  },
  googleLogin: (idToken, referralCode) => {
    return client.post('/auth/google/login', { id_token: idToken, referral_code: referralCode || undefined });
  },
  getCurrentUser: () => {
    return client.get('/auth/me');
  },
  updateProfile: (userId, payload) => {
    return client.put(`/users/${userId}`, payload);
  },
  changePassword: (payload) => {
    return client.put('/users/me/password', payload);
  },

  // Cart (account-backed, syncs across devices once logged in)
  getCart: () => {
    return client.get('/cart');
  },
  addToCart: (cartItem) => {
    return client.post('/cart/add', cartItem);
  },
  updateCartItemByProduct: (productId, quantity) => {
    return client.put(`/cart/product/${productId}`, { quantity });
  },
  removeFromCartByProduct: (productId) => {
    return client.delete(`/cart/product/${productId}`);
  },
  swapCartItemVariant: (productId, newProductId) => {
    return client.put(`/cart/product/${productId}/swap`, { new_product_id: newProductId });
  },
  clearCart: () => {
    return client.delete('/cart');
  },
  syncCart: (items) => {
    return client.post('/cart/sync', { items });
  },

  // Orders
  createOrder: (orderData) => {
    return client.post('/orders', orderData);
  },
  getOrders: () => {
    return client.get('/orders');
  },
  getOrderById: (id) => {
    return client.get(`/orders/${id}`);
  },
  updateOrder: (id, orderUpdate) => {
    return client.put(`/orders/${id}`, orderUpdate);
  },
  cancelOrder: (id, reason, refundMethod = 'original') => {
    return client.post(`/orders/${id}/cancel`, { reason, refund_method: refundMethod });
  },
  cancelOrderItem: (orderId, itemId, reason, refundMethod = 'original') => {
    return client.post(`/orders/${orderId}/items/${itemId}/cancel`, { reason, refund_method: refundMethod });
  },
  getAllOrders: (skip = 0, limit = 100) => {
    return client.get('/orders/admin/all', { params: { skip, limit } });
  },
  downloadInvoice: (id) => {
    return client.get(`/orders/${id}/invoice`, { responseType: 'blob' });
  },
  reorder: (id) => {
    return client.get(`/orders/${id}/reorder`);
  },
  trackOrder: (orderNumber, email) => {
    return client.post('/orders/track', { order_number: orderNumber, email });
  },

  // Reviews
  getProductReviews: (productId) => {
    return client.get(`/products/${productId}/reviews`);
  },
  createReview: (reviewData) => {
    return client.post('/reviews', reviewData);
  },
  voteReviewHelpful: (reviewId) => {
    return client.post(`/reviews/${reviewId}/helpful`);
  },
  uploadReviewPhotos: (reviewId, files) => {
    const formData = new FormData();
    files.forEach((file) => formData.append('files', file));
    return client.post(`/reviews/${reviewId}/photos`, formData);
  },
  setSellerReply: (reviewId, sellerReply) => {
    return client.put(`/reviews/${reviewId}/seller-reply`, { seller_reply: sellerReply });
  },
  deleteSellerReply: (reviewId) => {
    return client.delete(`/reviews/${reviewId}/seller-reply`);
  },

  // Product Q&A
  getProductQuestions: (productId) => {
    return client.get(`/products/${productId}/questions`);
  },
  askQuestion: (productId, question) => {
    return client.post('/questions', { product_id: productId, question });
  },
  answerQuestion: (questionId, answer) => {
    return client.post(`/questions/${questionId}/answers`, { answer });
  },
  deleteQuestion: (questionId) => {
    return client.delete(`/questions/${questionId}`);
  },
  deleteAnswer: (answerId) => {
    return client.delete(`/answers/${answerId}`);
  },

  // Payments - Stripe
  createPaymentIntent: (orderId, { saveCard, paymentMethodId } = {}) => {
    return client.post('/payments/create-payment-intent', null, {
      params: { order_id: orderId, save_card: saveCard || undefined, payment_method_id: paymentMethodId || undefined },
    });
  },
  confirmPayment: (orderId, paymentIntentId) => {
    return client.post('/payments/confirm', null, {
      params: { order_id: orderId, payment_intent_id: paymentIntentId },
    });
  },
  getSavedCards: () => {
    return client.get('/payments/saved-cards');
  },
  deleteSavedCard: (paymentMethodId) => {
    return client.delete(`/payments/saved-cards/${paymentMethodId}`);
  },

  // Payments - Razorpay
  createRazorpayOrder: (orderId) => {
    return client.post('/payments/razorpay/create-order', null, { params: { order_id: orderId } });
  },
  verifyRazorpayPayment: (params) => {
    return client.post('/payments/razorpay/verify', null, { params });
  },

  getPaymentStatus: (orderId) => {
    return client.get(`/payments/${orderId}`);
  },

  // Coupons
  validateCoupon: (code, orderTotal) => {
    return client.post('/coupons/validate', { code, order_total: orderTotal });
  },
  getActiveCoupons: () => {
    return client.get('/coupons/active');
  },
  getFeaturedCoupon: () => {
    return client.get('/coupons/featured');
  },
  getCoupons: () => {
    return client.get('/coupons');
  },
  createCoupon: (coupon) => {
    return client.post('/coupons', coupon);
  },
  updateCoupon: (id, coupon) => {
    return client.put(`/coupons/${id}`, coupon);
  },
  deleteCoupon: (id) => {
    return client.delete(`/coupons/${id}`);
  },

  // Recommendations
  getRecommendationsForYou: (limit = 8) => {
    return client.get('/recommendations/for-you', { params: { limit } });
  },

  // Stock alerts ("notify me" when back in stock)
  getStockAlertStatus: (productId) => {
    return client.get(`/products/${productId}/notify-me`);
  },
  subscribeStockAlert: (productId) => {
    return client.post(`/products/${productId}/notify-me`);
  },
  unsubscribeStockAlert: (productId) => {
    return client.delete(`/products/${productId}/notify-me`);
  },
  getStockAlertPendingCounts: () => {
    return client.get('/stock-alerts/admin/pending-counts');
  },

  // Wishlist (account-backed, syncs across devices once logged in)
  getWishlist: () => {
    return client.get('/wishlist');
  },
  addToWishlist: (productId) => {
    return client.post(`/wishlist/${productId}`);
  },
  removeFromWishlistApi: (productId) => {
    return client.delete(`/wishlist/${productId}`);
  },
  syncWishlist: (productIds) => {
    return client.post('/wishlist/sync', { product_ids: productIds });
  },
  getWishlistShareStatus: () => {
    return client.get('/wishlist/share');
  },
  enableWishlistShare: () => {
    return client.post('/wishlist/share');
  },
  disableWishlistShare: () => {
    return client.delete('/wishlist/share');
  },
  getSharedWishlist: (token) => {
    return client.get(`/wishlist/shared/${token}`);
  },
  getWishlistCollections: () => {
    return client.get('/wishlist/collections');
  },
  createWishlistCollection: (name) => {
    return client.post('/wishlist/collections', { name });
  },
  renameWishlistCollection: (collectionId, name) => {
    return client.put(`/wishlist/collections/${collectionId}`, { name });
  },
  deleteWishlistCollection: (collectionId) => {
    return client.delete(`/wishlist/collections/${collectionId}`);
  },
  moveWishlistItemToList: (productId, collectionId) => {
    return client.put(`/wishlist/${productId}/list`, { collection_id: collectionId });
  },

  // Saved for Later (account-backed, syncs across devices once logged in)
  getSavedForLater: () => {
    return client.get('/saved-for-later');
  },
  saveForLater: (productId, quantity = 1) => {
    return client.post(`/saved-for-later/${productId}`, { quantity });
  },
  removeSavedForLater: (productId) => {
    return client.delete(`/saved-for-later/${productId}`);
  },

  // Recently viewed (account-backed when logged in, browser-local for guests)
  getRecentlyViewed: (limit = 8, exclude = null) => {
    return client.get('/recently-viewed', { params: { limit, exclude } });
  },
  recordRecentlyViewed: (productId) => {
    return client.post(`/recently-viewed/${productId}`);
  },

  // Addresses
  getAddresses: () => {
    return client.get('/addresses');
  },
  createAddress: (address) => {
    return client.post('/addresses', address);
  },
  updateAddress: (id, address) => {
    return client.put(`/addresses/${id}`, address);
  },
  deleteAddress: (id) => {
    return client.delete(`/addresses/${id}`);
  },
  setDefaultAddress: (id) => {
    return client.post(`/addresses/${id}/default`);
  },

  // Returns & exchanges (self-service, within the 7-day return window)
  createReturnRequest: (orderId, itemId, payload) => {
    return client.post(`/orders/${orderId}/items/${itemId}/return-request`, payload);
  },
  getMyReturnRequests: () => {
    return client.get('/return-requests');
  },
  getAdminReturnRequests: () => {
    return client.get('/return-requests/admin/all');
  },
  updateReturnRequestStatus: (id, status) => {
    return client.put(`/return-requests/${id}`, { status });
  },

  // Help Center support tickets ("Need Help?" self-service flow)
  createSupportTicket: (payload) => client.post('/support/tickets', payload),
  getMyTickets: () => client.get('/support/tickets'),
  getAdminTickets: (status) => client.get('/support/tickets/admin/all', { params: status ? { status } : {} }),
  updateSupportTicket: (id, payload) => client.put(`/support/tickets/${id}`, payload),

  // Support ticket conversation thread ("chat with us" follow-up on a ticket)
  getTicketThread: (id) => client.get(`/support/tickets/${id}/messages`),
  sendTicketMessage: (id, message) => client.post(`/support/tickets/${id}/messages`, { message }),
  sendAdminTicketMessage: (id, message) => client.post(`/support/tickets/${id}/admin-messages`, { message }),
  getSupportUnreadCount: () => client.get('/support/tickets/unread-count'),

  // Loyalty ("Hills Rewards" points - earn on delivery, redeem at checkout)
  getLoyaltyBalance: () => client.get('/loyalty/balance'),
  getLoyaltyTransactions: () => client.get('/loyalty/transactions'),

  // Referrals ("Invite & Earn" - share a code, earn points when a referred friend's first order is delivered)
  getMyReferrals: () => client.get('/referrals/me'),

  // Gift Cards (buy one for yourself or a friend, redeem the balance at checkout)
  purchaseGiftCard: (payload) => client.post('/gift-cards', payload),
  createGiftCardPaymentIntent: (giftCardId) => client.post(`/gift-cards/${giftCardId}/stripe/create-intent`),
  confirmGiftCardStripePayment: (giftCardId, paymentIntentId) =>
    client.post(`/gift-cards/${giftCardId}/stripe/confirm`, null, { params: { payment_intent_id: paymentIntentId } }),
  createGiftCardRazorpayOrder: (giftCardId) => client.post(`/gift-cards/${giftCardId}/razorpay/create-order`),
  verifyGiftCardRazorpayPayment: (giftCardId, params) =>
    client.post(`/gift-cards/${giftCardId}/razorpay/verify`, null, { params }),
  validateGiftCard: (code) => client.post('/gift-cards/validate', { code }),
  getMyGiftCards: () => client.get('/gift-cards/mine'),

  // Notifications (the header bell's feed - order status, price-drop,
  // back-in-stock, return/support and loyalty-points updates)
  getNotifications: () => client.get('/notifications'),
  getUnreadNotificationCount: () => client.get('/notifications/unread-count'),
  markNotificationRead: (id) => client.post(`/notifications/${id}/read`),
  markAllNotificationsRead: () => client.post('/notifications/read-all'),

  // CRM
  getCRMOverview: () => client.get('/crm/overview'),
  getCRMCustomers: (params) => client.get('/crm/customers', { params }),
  getCRMCustomer: (id) => client.get('/crm/customers/' + id),
  getCRMLeads: (params) => client.get('/crm/leads', { params }),
  createCRMLead: (lead) => client.post('/crm/leads', lead),
  updateCRMLead: (id, lead) => client.patch('/crm/leads/' + id, lead),
  getCRMActivities: (params) => client.get('/crm/activities', { params }),
  createCRMActivity: (activity) => client.post('/crm/activities', activity),
  updateCRMActivity: (id, activity) => client.patch('/crm/activities/' + id, activity),

  // Collections (curated "edits" of catalogue products, shown on the homepage)
  getCollections: () => client.get('/collections'),
  getCollectionBySlug: (slug) => client.get(`/collections/${slug}`),
  getAdminCollections: () => client.get('/admin/collections'),
  getAdminCollection: (id) => client.get(`/admin/collections/${id}`),
  createCollection: (collection) => client.post('/admin/collections', collection),
  updateCollection: (id, collection) => client.put(`/admin/collections/${id}`, collection),
  deleteCollection: (id) => client.delete(`/admin/collections/${id}`),
  addProductToCollection: (collectionId, productId, displayOrder = 0) =>
    client.post(`/admin/collections/${collectionId}/products`, { product_id: productId, display_order: displayOrder }),
  removeProductFromCollection: (collectionId, productId) =>
    client.delete(`/admin/collections/${collectionId}/products/${productId}`),
};

export default api;

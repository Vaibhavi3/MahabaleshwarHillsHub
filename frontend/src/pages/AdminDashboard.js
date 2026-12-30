import React, { useEffect, useState, useCallback } from 'react';
import { useSelector } from 'react-redux';
import { Link } from 'react-router-dom';
import api, { getImageUrl } from '../api/axiosConfig';
import toast from 'react-hot-toast';
import TicketThread from '../components/TicketThread';
import { CARRIERS } from '../constants/carriers';

const EMPTY_FORM = {
  id: null,
  name: '',
  description: '',
  price: '',
  mrp: '',
  stock: '',
  category: 'socks',
  image_url: '',
  color: '',
  size: '',
  material: '',
};

const ORDER_STATUSES = ['pending', 'confirmed', 'shipped', 'delivered', 'cancelled'];
const RETURN_REQUEST_STATUSES = ['requested', 'approved', 'rejected', 'picked_up', 'completed'];
const TICKET_STATUSES = ['open', 'in_progress', 'resolved'];
const TICKET_CATEGORY_LABELS = {
  order: 'Order related',
  payment: 'Payment related',
  product: 'Product related',
  account: 'Account related',
  other: 'Something else',
};

const EMPTY_COUPON_FORM = {
  id: null,
  code: '',
  description: '',
  discount_type: 'percent',
  discount_value: '',
  min_order_value: '0',
  max_discount: '',
  usage_limit: '',
  is_active: true,
  expires_at: '',
  is_featured: false,
};

// UTC ISO string -> the "YYYY-MM-DDTHH:mm" shape a datetime-local input
// needs, rendered in the browser's own local time (matches what typing a
// new value into that same input produces via `new Date(value)`).
const toDatetimeLocalValue = (isoString) => {
  if (!isoString) return '';
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

const EMPTY_COLLECTION_FORM = {
  id: null,
  title: '',
  slug: '',
  description: '',
  banner_image_url: '',
  display_order: '0',
  is_active: true,
};

const EMPTY_BUNDLE_FORM = {
  id: null,
  title: '',
  slug: '',
  description: '',
  banner_image_url: '',
  bundle_price: '',
  display_order: '0',
  is_active: true,
};

const AdminDashboard = () => {
  const { user } = useSelector((state) => state.auth);
  const [tab, setTab] = useState('products');
  const [products, setProducts] = useState([]);
  const [orders, setOrders] = useState([]);
  const [coupons, setCoupons] = useState([]);
  const [returnRequests, setReturnRequests] = useState([]);
  const [tickets, setTickets] = useState([]);
  const [shippingDrafts, setShippingDrafts] = useState({});
  const [savingShippingId, setSavingShippingId] = useState(null);
  const [expandedTicketId, setExpandedTicketId] = useState(null);
  const [page, setPage] = useState(0);
  const [form, setForm] = useState(EMPTY_FORM);
  const [couponForm, setCouponForm] = useState(EMPTY_COUPON_FORM);
  const [loading, setLoading] = useState(true);
  const [alertCounts, setAlertCounts] = useState({});
  const [collections, setCollections] = useState([]);
  const [collectionForm, setCollectionForm] = useState(EMPTY_COLLECTION_FORM);
  const [expandedCollectionId, setExpandedCollectionId] = useState(null);
  const [expandedCollection, setExpandedCollection] = useState(null);
  const [productSearchTerm, setProductSearchTerm] = useState('');
  const [productSearchResults, setProductSearchResults] = useState([]);
  const [bundles, setBundles] = useState([]);
  const [bundleForm, setBundleForm] = useState(EMPTY_BUNDLE_FORM);
  const [expandedBundleId, setExpandedBundleId] = useState(null);
  const [expandedBundle, setExpandedBundle] = useState(null);
  const [bundleAddQty, setBundleAddQty] = useState('1');

  const loadProducts = useCallback(async () => {
    try {
      const response = await api.getProducts(page * 20, 20);
      setProducts(response.data);
    } catch (error) {
      toast.error('Failed to load products');
    }
    try {
      const countsResponse = await api.getStockAlertPendingCounts();
      setAlertCounts(countsResponse.data);
    } catch (error) {
      // non-critical - the product table just won't show waiting counts
    }
  }, [page]);

  const loadOrders = useCallback(async () => {
    try {
      const response = await api.getAllOrders();
      setOrders(response.data);
    } catch (error) {
      toast.error('Failed to load orders');
    }
  }, []);

  const loadCoupons = useCallback(async () => {
    try {
      const response = await api.getCoupons();
      setCoupons(response.data);
    } catch (error) {
      toast.error('Failed to load offers');
    }
  }, []);

  const loadReturnRequests = useCallback(async () => {
    try {
      const response = await api.getAdminReturnRequests();
      setReturnRequests(response.data);
    } catch (error) {
      toast.error('Failed to load return requests');
    }
  }, []);

  const loadTickets = useCallback(async () => {
    try {
      const response = await api.getAdminTickets();
      setTickets(response.data);
    } catch (error) {
      toast.error('Failed to load support tickets');
    }
  }, []);

  const loadCollections = useCallback(async () => {
    try {
      const response = await api.getAdminCollections();
      setCollections(response.data);
    } catch (error) {
      toast.error('Failed to load collections');
    }
  }, []);

  const loadExpandedCollection = useCallback(async (id) => {
    try {
      const response = await api.getAdminCollection(id);
      setExpandedCollection(response.data);
    } catch (error) {
      toast.error('Failed to load collection products');
    }
  }, []);

  useEffect(() => {
    if (expandedCollectionId == null) {
      setExpandedCollection(null);
      return;
    }
    loadExpandedCollection(expandedCollectionId);
  }, [expandedCollectionId, loadExpandedCollection]);

  const loadBundles = useCallback(async () => {
    try {
      const response = await api.getAdminBundles();
      setBundles(response.data);
    } catch (error) {
      toast.error('Failed to load gift sets');
    }
  }, []);

  const loadExpandedBundle = useCallback(async (id) => {
    try {
      const response = await api.getAdminBundle(id);
      setExpandedBundle(response.data);
    } catch (error) {
      toast.error('Failed to load gift set items');
    }
  }, []);

  useEffect(() => {
    if (expandedBundleId == null) {
      setExpandedBundle(null);
      return;
    }
    loadExpandedBundle(expandedBundleId);
  }, [expandedBundleId, loadExpandedBundle]);

  useEffect(() => {
    if (!user?.is_admin) return;
    setLoading(true);
    const load =
      tab === 'products'
        ? loadProducts()
        : tab === 'orders'
        ? loadOrders()
        : tab === 'returns'
        ? loadReturnRequests()
        : tab === 'support'
        ? loadTickets()
        : tab === 'collections'
        ? loadCollections()
        : tab === 'bundles'
        ? loadBundles()
        : loadCoupons();
    load.finally(() => setLoading(false));
  }, [tab, loadProducts, loadOrders, loadCoupons, loadReturnRequests, loadTickets, loadCollections, loadBundles, user]);

  if (!user?.is_admin) {
    return <div className="container mx-auto px-4 py-16 text-center text-gray-600">Admin access only</div>;
  }

  const handleFormChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const handleSubmitProduct = async (e) => {
    e.preventDefault();
    const payload = {
      name: form.name,
      description: form.description,
      price: parseFloat(form.price),
      mrp: form.mrp ? parseFloat(form.mrp) : null,
      stock: parseInt(form.stock, 10),
      category: form.category,
      image_url: form.image_url,
      color: form.color,
      size: form.size,
      material: form.material,
    };
    try {
      if (form.id) {
        await api.updateProduct(form.id, payload);
        toast.success('Product updated');
      } else {
        await api.createProduct(payload);
        toast.success('Product created');
      }
      setForm(EMPTY_FORM);
      loadProducts();
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Save failed');
    }
  };

  const handleEdit = (product) => {
    setForm({
      id: product.id,
      name: product.name,
      description: product.description || '',
      price: product.price,
      mrp: product.mrp || '',
      stock: product.stock,
      category: product.category,
      image_url: product.image_url || '',
      color: product.color || '',
      size: product.size || '',
      material: product.material || '',
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this product?')) return;
    try {
      await api.deleteProduct(id);
      toast.success('Product deleted');
      loadProducts();
    } catch (error) {
      toast.error('Delete failed');
    }
  };

  const handleOrderStatus = async (orderId, status) => {
    try {
      await api.updateOrder(orderId, { status });
      toast.success('Order updated');
      loadOrders();
    } catch (error) {
      toast.error('Update failed');
    }
  };

  const getShippingDraft = (order) =>
    shippingDrafts[order.id] || { carrier: order.carrier || '', tracking_number: order.tracking_number || '' };

  const handleShippingDraftChange = (orderId, field, value) => {
    setShippingDrafts((prev) => ({
      ...prev,
      [orderId]: { ...(prev[orderId] || {}), [field]: value },
    }));
  };

  const handleSaveShipping = async (order) => {
    const draft = getShippingDraft(order);
    setSavingShippingId(order.id);
    try {
      await api.updateOrder(order.id, {
        carrier: draft.carrier || null,
        tracking_number: draft.tracking_number.trim() || null,
      });
      toast.success('Shipping details saved');
      setShippingDrafts((prev) => {
        const next = { ...prev };
        delete next[order.id];
        return next;
      });
      loadOrders();
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Could not save shipping details');
    } finally {
      setSavingShippingId(null);
    }
  };

  const handleReturnRequestStatus = async (requestId, status) => {
    try {
      await api.updateReturnRequestStatus(requestId, status);
      toast.success('Request updated');
      loadReturnRequests();
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Update failed');
    }
  };

  const handleTicketStatus = async (ticketId, status) => {
    try {
      await api.updateSupportTicket(ticketId, { status });
      toast.success('Ticket updated');
      loadTickets();
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Update failed');
    }
  };

  const handleCouponFormChange = (e) => {
    const { name, value, type, checked } = e.target;
    setCouponForm({ ...couponForm, [name]: type === 'checkbox' ? checked : value });
  };

  const handleSubmitCoupon = async (e) => {
    e.preventDefault();
    const payload = {
      code: couponForm.code.trim().toUpperCase(),
      description: couponForm.description || undefined,
      discount_type: couponForm.discount_type,
      discount_value: parseFloat(couponForm.discount_value),
      min_order_value: parseFloat(couponForm.min_order_value) || 0,
      max_discount: couponForm.max_discount ? parseFloat(couponForm.max_discount) : undefined,
      usage_limit: couponForm.usage_limit ? parseInt(couponForm.usage_limit, 10) : undefined,
      is_active: couponForm.is_active,
      expires_at: couponForm.expires_at ? new Date(couponForm.expires_at).toISOString() : undefined,
      is_featured: couponForm.is_featured,
    };
    if (payload.is_featured && !payload.expires_at) {
      toast.error('A Flash Sale needs an expiry date/time to count down to');
      return;
    }
    try {
      if (couponForm.id) {
        // Code can't be changed via the admin update endpoint - drop it.
        const { code, ...updatePayload } = payload;
        await api.updateCoupon(couponForm.id, updatePayload);
        toast.success('Offer updated');
      } else {
        await api.createCoupon(payload);
        toast.success('Offer created');
      }
      setCouponForm(EMPTY_COUPON_FORM);
      loadCoupons();
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Save failed');
    }
  };

  const handleEditCoupon = (coupon) => {
    setCouponForm({
      id: coupon.id,
      code: coupon.code,
      description: coupon.description || '',
      discount_type: coupon.discount_type,
      discount_value: coupon.discount_value,
      min_order_value: coupon.min_order_value,
      max_discount: coupon.max_discount || '',
      usage_limit: coupon.usage_limit || '',
      is_active: coupon.is_active,
      expires_at: toDatetimeLocalValue(coupon.expires_at),
      is_featured: coupon.is_featured || false,
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDeleteCoupon = async (id) => {
    if (!window.confirm('Delete this offer?')) return;
    try {
      await api.deleteCoupon(id);
      toast.success('Offer deleted');
      loadCoupons();
    } catch (error) {
      toast.error('Delete failed');
    }
  };

  const handleCollectionFormChange = (e) => {
    const { name, value, type, checked } = e.target;
    setCollectionForm({ ...collectionForm, [name]: type === 'checkbox' ? checked : value });
  };

  const handleSubmitCollection = async (e) => {
    e.preventDefault();
    const payload = {
      title: collectionForm.title,
      slug: collectionForm.slug || undefined,
      description: collectionForm.description || undefined,
      banner_image_url: collectionForm.banner_image_url || undefined,
      display_order: parseInt(collectionForm.display_order, 10) || 0,
      is_active: collectionForm.is_active,
    };
    try {
      if (collectionForm.id) {
        await api.updateCollection(collectionForm.id, payload);
        toast.success('Collection updated');
      } else {
        await api.createCollection(payload);
        toast.success('Collection created');
      }
      setCollectionForm(EMPTY_COLLECTION_FORM);
      loadCollections();
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Save failed');
    }
  };

  const handleEditCollection = (collection) => {
    setCollectionForm({
      id: collection.id,
      title: collection.title,
      slug: collection.slug,
      description: collection.description || '',
      banner_image_url: collection.banner_image_url || '',
      display_order: String(collection.display_order),
      is_active: collection.is_active,
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDeleteCollection = async (id) => {
    if (!window.confirm('Delete this collection?')) return;
    try {
      await api.deleteCollection(id);
      toast.success('Collection deleted');
      if (expandedCollectionId === id) setExpandedCollectionId(null);
      loadCollections();
    } catch (error) {
      toast.error('Delete failed');
    }
  };

  const handleSearchProducts = async (e) => {
    e.preventDefault();
    const term = productSearchTerm.trim();
    if (!term) return;
    try {
      const response = await api.searchProducts(term);
      setProductSearchResults(response.data);
    } catch (error) {
      toast.error('Search failed');
    }
  };

  const handleAddProductToCollection = async (collectionId, productId) => {
    try {
      await api.addProductToCollection(collectionId, productId);
      toast.success('Added to collection');
      loadCollections();
      loadExpandedCollection(collectionId);
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Could not add product');
    }
  };

  const handleRemoveProductFromCollection = async (collectionId, productId) => {
    try {
      await api.removeProductFromCollection(collectionId, productId);
      loadCollections();
      loadExpandedCollection(collectionId);
    } catch (error) {
      toast.error('Could not remove product');
    }
  };

  const handleBundleFormChange = (e) => {
    const { name, value, type, checked } = e.target;
    setBundleForm({ ...bundleForm, [name]: type === 'checkbox' ? checked : value });
  };

  const handleSubmitBundle = async (e) => {
    e.preventDefault();
    const payload = {
      title: bundleForm.title,
      slug: bundleForm.slug || undefined,
      description: bundleForm.description || undefined,
      banner_image_url: bundleForm.banner_image_url || undefined,
      bundle_price: parseFloat(bundleForm.bundle_price),
      display_order: parseInt(bundleForm.display_order, 10) || 0,
      is_active: bundleForm.is_active,
    };
    if (!payload.bundle_price || payload.bundle_price <= 0) {
      toast.error('Enter a valid set price');
      return;
    }
    try {
      if (bundleForm.id) {
        await api.updateBundle(bundleForm.id, payload);
        toast.success('Gift set updated');
      } else {
        await api.createBundle(payload);
        toast.success('Gift set created');
      }
      setBundleForm(EMPTY_BUNDLE_FORM);
      loadBundles();
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Save failed');
    }
  };

  const handleEditBundle = (bundle) => {
    setBundleForm({
      id: bundle.id,
      title: bundle.title,
      slug: bundle.slug,
      description: bundle.description || '',
      banner_image_url: bundle.banner_image_url || '',
      bundle_price: String(bundle.bundle_price),
      display_order: String(bundle.display_order),
      is_active: bundle.is_active,
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDeleteBundle = async (id) => {
    if (!window.confirm('Delete this gift set?')) return;
    try {
      await api.deleteBundle(id);
      toast.success('Gift set deleted');
      if (expandedBundleId === id) setExpandedBundleId(null);
      loadBundles();
    } catch (error) {
      toast.error('Delete failed');
    }
  };

  const handleAddProductToBundle = async (bundleId, productId) => {
    try {
      await api.addProductToBundle(bundleId, productId, Math.max(1, parseInt(bundleAddQty, 10) || 1));
      toast.success('Added to gift set');
      setBundleAddQty('1');
      loadBundles();
      loadExpandedBundle(bundleId);
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Could not add product');
    }
  };

  const handleRemoveProductFromBundle = async (bundleId, productId) => {
    try {
      await api.removeProductFromBundle(bundleId, productId);
      loadBundles();
      loadExpandedBundle(bundleId);
    } catch (error) {
      toast.error('Could not remove product');
    }
  };

  return (
    <div className="container mx-auto px-4 py-8">
      <div className="flex flex-wrap justify-between items-center gap-3 mb-8"><h1 className="text-3xl font-bold">Admin Dashboard</h1><Link to="/crm" className="btn-primary">Open CRM</Link></div>

      <div className="flex gap-4 mb-8 border-b">
        <button
          className={`pb-2 font-semibold ${tab === 'products' ? 'text-purple-600 border-b-2 border-purple-600' : 'text-gray-500'}`}
          onClick={() => setTab('products')}
        >
          Products
        </button>
        <button
          className={`pb-2 font-semibold ${tab === 'orders' ? 'text-purple-600 border-b-2 border-purple-600' : 'text-gray-500'}`}
          onClick={() => setTab('orders')}
        >
          Orders
        </button>
        <button
          className={`pb-2 font-semibold ${tab === 'offers' ? 'text-purple-600 border-b-2 border-purple-600' : 'text-gray-500'}`}
          onClick={() => setTab('offers')}
        >
          Offers
        </button>
        <button
          className={`pb-2 font-semibold ${tab === 'collections' ? 'text-purple-600 border-b-2 border-purple-600' : 'text-gray-500'}`}
          onClick={() => setTab('collections')}
        >
          Collections
        </button>
        <button
          className={`pb-2 font-semibold ${tab === 'bundles' ? 'text-purple-600 border-b-2 border-purple-600' : 'text-gray-500'}`}
          onClick={() => setTab('bundles')}
        >
          Gift Sets
        </button>
        <button
          className={`pb-2 font-semibold ${tab === 'returns' ? 'text-purple-600 border-b-2 border-purple-600' : 'text-gray-500'}`}
          onClick={() => setTab('returns')}
        >
          Returns
        </button>
        <button
          className={`pb-2 font-semibold ${tab === 'support' ? 'text-purple-600 border-b-2 border-purple-600' : 'text-gray-500'}`}
          onClick={() => setTab('support')}
        >
          Support
        </button>
      </div>

      {tab === 'products' && (
        <>
          <form
            onSubmit={handleSubmitProduct}
            className="bg-white rounded-lg shadow p-6 mb-8 grid grid-cols-1 md:grid-cols-3 gap-4"
          >
            <input name="name" value={form.name} onChange={handleFormChange} placeholder="Name" required className="border rounded-lg px-4 py-2" />
            <select name="category" value={form.category} onChange={handleFormChange} className="border rounded-lg px-4 py-2">
              <option value="socks">Socks</option>
              <option value="slidders">Slidders</option>
              <option value="bags">Bags</option>
            </select>
            <input name="price" type="number" step="0.01" min="0" value={form.price} onChange={handleFormChange} placeholder="Price" required className="border rounded-lg px-4 py-2" />
            <input
              name="mrp"
              type="number"
              step="0.01"
              min="0"
              value={form.mrp}
              onChange={handleFormChange}
              placeholder="MRP / Compare-at price (optional)"
              className="border rounded-lg px-4 py-2"
            />
            <input name="stock" type="number" min="0" value={form.stock} onChange={handleFormChange} placeholder="Stock" required className="border rounded-lg px-4 py-2" />
            <input name="color" value={form.color} onChange={handleFormChange} placeholder="Color" className="border rounded-lg px-4 py-2" />
            <input name="size" value={form.size} onChange={handleFormChange} placeholder="Size" className="border rounded-lg px-4 py-2" />
            <input name="material" value={form.material} onChange={handleFormChange} placeholder="Material" className="border rounded-lg px-4 py-2" />
            <input
              name="image_url"
              value={form.image_url}
              onChange={handleFormChange}
              placeholder="/static/products/.../x.jpg"
              className="border rounded-lg px-4 py-2 md:col-span-2"
            />
            <textarea
              name="description"
              value={form.description}
              onChange={handleFormChange}
              placeholder="Description"
              className="border rounded-lg px-4 py-2 md:col-span-3"
            />
            <div className="md:col-span-3 flex gap-3">
              <button type="submit" className="btn-primary">
                {form.id ? 'Update Product' : 'Add Product'}
              </button>
              {form.id && (
                <button type="button" onClick={() => setForm(EMPTY_FORM)} className="btn-secondary">
                  Cancel Edit
                </button>
              )}
            </div>
          </form>

          {loading ? (
            <div className="text-center text-gray-600">Loading...</div>
          ) : (
            <div className="bg-white rounded-lg shadow overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-gray-50 text-left">
                  <tr>
                    <th className="p-3">Name</th>
                    <th className="p-3">Category</th>
                    <th className="p-3">Color</th>
                    <th className="p-3">Price</th>
                    <th className="p-3">Stock</th>
                    <th className="p-3"></th>
                  </tr>
                </thead>
                <tbody>
                  {products.map((p) => (
                    <tr key={p.id} className="border-t">
                      <td className="p-3">{p.name}</td>
                      <td className="p-3">{p.category}</td>
                      <td className="p-3">{p.color}</td>
                      <td className="p-3">
                        ₹{p.price}
                        {p.mrp > p.price && (
                          <span className="ml-1.5 text-xs text-muted line-through">₹{p.mrp}</span>
                        )}
                      </td>
                      <td className="p-3">
                        {p.stock}
                        {p.stock <= 0 && alertCounts[String(p.id)] > 0 && (
                          <span
                            className="ml-2 inline-block bg-amber-100 text-amber-800 text-xs font-semibold px-2 py-0.5 rounded-full"
                            title="Customers waiting for a back-in-stock email"
                          >
                            {alertCounts[String(p.id)]} waiting
                          </span>
                        )}
                      </td>
                      <td className="p-3 flex gap-3">
                        <button onClick={() => handleEdit(p)} className="text-purple-600 hover:underline">
                          Edit
                        </button>
                        <button onClick={() => handleDelete(p.id)} className="text-red-600 hover:underline">
                          Delete
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <div className="flex justify-between items-center mt-4">
            <button onClick={() => setPage(Math.max(0, page - 1))} disabled={page === 0} className="btn-secondary disabled:opacity-50">
              Previous
            </button>
            <span>Page {page + 1}</span>
            <button onClick={() => setPage(page + 1)} disabled={products.length < 20} className="btn-secondary disabled:opacity-50">
              Next
            </button>
          </div>
        </>
      )}

      {tab === 'orders' &&
        (loading ? (
          <div className="text-center text-gray-600">Loading...</div>
        ) : (
          <div className="space-y-4">
            {orders.map((order) => (
              <div key={order.id} className="bg-white rounded-lg shadow p-6">
                <div className="flex flex-wrap justify-between items-center gap-2 mb-3">
                  <div>
                    <p className="font-semibold flex items-center gap-1.5">
                      {order.order_number}
                      {order.is_gift && (
                        <span className="bg-brand-light/30 text-brand-dark text-[11px] font-bold uppercase px-2 py-0.5 rounded-full">
                          Gift
                        </span>
                      )}
                    </p>
                    <p className="text-sm text-gray-500">{new Date(order.created_at).toLocaleString()}</p>
                  </div>
                  <select
                    value={order.status}
                    onChange={(e) => handleOrderStatus(order.id, e.target.value)}
                    className="border rounded-lg px-3 py-1"
                  >
                    {ORDER_STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
                <p className="text-sm text-gray-600 mb-2">{order.shipping_address}</p>
                <div className="flex flex-wrap items-end gap-2 bg-surface rounded-lg px-3 py-2.5 mb-2">
                  <div>
                    <label className="block text-[11px] font-semibold text-muted mb-1">Carrier</label>
                    <select
                      value={getShippingDraft(order).carrier}
                      onChange={(e) => handleShippingDraftChange(order.id, 'carrier', e.target.value)}
                      className="border rounded px-2 py-1 text-sm"
                    >
                      <option value="">Not set</option>
                      {CARRIERS.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-muted mb-1">Tracking ID</label>
                    <input
                      type="text"
                      value={getShippingDraft(order).tracking_number}
                      onChange={(e) => handleShippingDraftChange(order.id, 'tracking_number', e.target.value)}
                      placeholder="e.g. EP123456789IN"
                      className="border rounded px-2 py-1 text-sm w-44"
                    />
                  </div>
                  <button
                    onClick={() => handleSaveShipping(order)}
                    disabled={savingShippingId === order.id}
                    className="btn-secondary px-3 py-1 text-xs disabled:opacity-50"
                  >
                    {savingShippingId === order.id ? 'Saving...' : 'Save Shipping Info'}
                  </button>
                  <span className="text-[11px] text-muted">
                    Shown to the customer on their order page and the public tracker, and included in the
                    "shipped" notification.
                  </span>
                </div>
                {order.is_gift && (
                  <p className="text-sm bg-brand-light/20 border border-brand-light rounded-lg px-3 py-2 mb-2">
                    <span className="font-bold text-ink">Gift note for packing:</span>{' '}
                    {order.gift_message ? `"${order.gift_message}"` : '(no message added - please pack as a gift)'}
                  </p>
                )}
                <div className="flex justify-between border-t pt-3">
                  <span className="text-gray-600">
                    Payment: {order.payment_status} ({order.payment_method})
                  </span>
                  <span className="font-bold">₹{order.total_amount.toFixed(2)}</span>
                </div>
                {order.refunded_amount > 0 && (
                  <p className="text-xs text-emerald-700 font-semibold mt-1">
                    ₹{order.refunded_amount.toFixed(2)} refunded{' '}
                    {order.refund_method === 'store_credit'
                      ? `as store credit (code ${order.store_credit_code})`
                      : `via ${order.payment_method}`}
                  </p>
                )}
                {order.payment_status === 'refund_failed' && (
                  <p className="text-xs text-red-600 font-semibold mt-1">
                    Automatic refund failed - refund this order manually via the {order.payment_method} dashboard
                  </p>
                )}
              </div>
            ))}
            {orders.length === 0 && <div className="text-center text-gray-600">No orders yet</div>}
          </div>
        ))}

      {tab === 'returns' &&
        (loading ? (
          <div className="text-center text-gray-600">Loading...</div>
        ) : (
          <div className="space-y-4">
            {returnRequests.map((r) => (
              <div key={r.id} className="bg-white rounded-lg shadow p-6">
                <div className="flex flex-wrap justify-between items-center gap-2 mb-3">
                  <div>
                    <p className="font-semibold">
                      {r.request_type === 'exchange' ? 'Exchange' : 'Return'} &middot; {r.product_name}
                    </p>
                    <p className="text-sm text-gray-500">
                      Order {r.order_number} &middot; Qty {r.quantity} &middot; {r.user_email}
                    </p>
                    <p className="text-sm text-gray-500">{new Date(r.created_at).toLocaleString()}</p>
                  </div>
                  <select
                    value={r.status}
                    onChange={(e) => handleReturnRequestStatus(r.id, e.target.value)}
                    disabled={r.status === 'completed'}
                    className="border rounded-lg px-3 py-1 disabled:bg-gray-100"
                  >
                    {RETURN_REQUEST_STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
                <p className="text-sm text-gray-600 mb-1">Reason: {r.reason}</p>
                {r.comment && <p className="text-sm text-gray-600 mb-1">Comment: {r.comment}</p>}
                {r.request_type === 'exchange' && (
                  <p className="text-sm text-gray-600">Exchange for: {r.exchange_product_name}</p>
                )}
                {r.request_type === 'return' && r.status !== 'completed' && r.refund_preference === 'store_credit' && (
                  <p className="text-sm text-gray-500">Customer asked for: instant store credit on refund</p>
                )}
                {r.request_type === 'return' && r.refund_status === 'refunded' && (
                  <p className="text-sm text-emerald-700 font-semibold">
                    ₹{r.refund_amount.toFixed(2)} refunded{' '}
                    {r.store_credit_code ? `as store credit (code ${r.store_credit_code})` : ''}
                  </p>
                )}
                {r.request_type === 'return' && r.refund_status === 'failed' && (
                  <p className="text-sm text-red-600 font-semibold">
                    Automatic refund failed - refund this item manually with the customer
                  </p>
                )}
              </div>
            ))}
            {returnRequests.length === 0 && <div className="text-center text-gray-600">No return/exchange requests yet</div>}
          </div>
        ))}

      {tab === 'support' &&
        (loading ? (
          <div className="text-center text-gray-600">Loading...</div>
        ) : (
          <div className="space-y-4">
            {tickets.map((t) => (
              <div key={t.id} className="bg-white rounded-lg shadow p-6">
                <div className="flex flex-wrap justify-between items-start gap-2 mb-3">
                  <div>
                    <p className="font-semibold">{t.subject}</p>
                    <p className="text-sm text-gray-500">
                      {TICKET_CATEGORY_LABELS[t.category] || t.category} &middot; {t.user_email}
                      {t.order_number && <> &middot; Order {t.order_number}</>}
                    </p>
                    <p className="text-sm text-gray-500">{new Date(t.created_at).toLocaleString()}</p>
                  </div>
                  <select
                    value={t.status}
                    onChange={(e) => handleTicketStatus(t.id, e.target.value)}
                    className="border rounded-lg px-3 py-1"
                  >
                    {TICKET_STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
                {expandedTicketId === t.id ? (
                  <div className="border-t pt-3">
                    <TicketThread ticketId={t.id} viewerType="admin" onThreadUpdate={loadTickets} />
                  </div>
                ) : (
                  <p className="text-sm text-gray-600 mb-3">{t.message}</p>
                )}
                <button
                  onClick={() => setExpandedTicketId(expandedTicketId === t.id ? null : t.id)}
                  className="mt-2 text-sm font-semibold text-brand hover:underline"
                >
                  {expandedTicketId === t.id ? 'Hide conversation' : 'View conversation / reply'}
                </button>
              </div>
            ))}
            {tickets.length === 0 && <div className="text-center text-gray-600">No support tickets yet</div>}
          </div>
        ))}

      {tab === 'offers' && (
        <>
          <form
            onSubmit={handleSubmitCoupon}
            className="bg-white rounded-lg shadow p-6 mb-8 grid grid-cols-1 md:grid-cols-3 gap-4"
          >
            <input
              name="code"
              value={couponForm.code}
              onChange={handleCouponFormChange}
              placeholder="Code (e.g. WELCOME10)"
              required
              disabled={!!couponForm.id}
              className="border rounded-lg px-4 py-2 uppercase disabled:bg-gray-100"
            />
            <select name="discount_type" value={couponForm.discount_type} onChange={handleCouponFormChange} className="border rounded-lg px-4 py-2">
              <option value="percent">Percent off</option>
              <option value="flat">Flat amount off</option>
            </select>
            <input
              name="discount_value"
              type="number"
              step="0.01"
              min="0.01"
              value={couponForm.discount_value}
              onChange={handleCouponFormChange}
              placeholder={couponForm.discount_type === 'percent' ? 'Discount %' : 'Discount ₹'}
              required
              className="border rounded-lg px-4 py-2"
            />
            <input
              name="min_order_value"
              type="number"
              step="0.01"
              min="0"
              value={couponForm.min_order_value}
              onChange={handleCouponFormChange}
              placeholder="Minimum order value (₹)"
              className="border rounded-lg px-4 py-2"
            />
            <input
              name="max_discount"
              type="number"
              step="0.01"
              min="0"
              value={couponForm.max_discount}
              onChange={handleCouponFormChange}
              placeholder="Max discount cap (₹, percent coupons only)"
              className="border rounded-lg px-4 py-2"
            />
            <input
              name="usage_limit"
              type="number"
              step="1"
              min="1"
              value={couponForm.usage_limit}
              onChange={handleCouponFormChange}
              placeholder="Usage limit (blank = unlimited)"
              className="border rounded-lg px-4 py-2"
            />
            <input
              name="expires_at"
              type="datetime-local"
              value={couponForm.expires_at}
              onChange={handleCouponFormChange}
              className="border rounded-lg px-4 py-2"
            />
            <label className="flex items-center gap-2 text-sm text-gray-700">
              <input type="checkbox" name="is_active" checked={couponForm.is_active} onChange={handleCouponFormChange} />
              Active (shown in "Available Offers" to shoppers)
            </label>
            <label className="flex items-center gap-2 text-sm text-gray-700">
              <input type="checkbox" name="is_featured" checked={couponForm.is_featured} onChange={handleCouponFormChange} />
              Feature as Flash Sale (homepage/shop countdown banner - needs an expiry above; only one offer can be featured at a time)
            </label>
            <textarea
              name="description"
              value={couponForm.description}
              onChange={handleCouponFormChange}
              placeholder="Description shown to shoppers (e.g. On orders above ₹499)"
              className="border rounded-lg px-4 py-2 md:col-span-3"
            />
            <div className="md:col-span-3 flex gap-3">
              <button type="submit" className="btn-primary">
                {couponForm.id ? 'Update Offer' : 'Add Offer'}
              </button>
              {couponForm.id && (
                <button type="button" onClick={() => setCouponForm(EMPTY_COUPON_FORM)} className="btn-secondary">
                  Cancel Edit
                </button>
              )}
            </div>
          </form>

          {loading ? (
            <div className="text-center text-gray-600">Loading...</div>
          ) : (
            <div className="bg-white rounded-lg shadow overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-gray-50 text-left">
                  <tr>
                    <th className="p-3">Code</th>
                    <th className="p-3">Discount</th>
                    <th className="p-3">Min Order</th>
                    <th className="p-3">Used</th>
                    <th className="p-3">Expires</th>
                    <th className="p-3">Status</th>
                    <th className="p-3"></th>
                  </tr>
                </thead>
                <tbody>
                  {coupons.map((c) => (
                    <tr key={c.id} className="border-t">
                      <td className="p-3 font-semibold">{c.code}</td>
                      <td className="p-3">{c.discount_type === 'percent' ? `${c.discount_value}%` : `₹${c.discount_value}`}</td>
                      <td className="p-3">₹{c.min_order_value}</td>
                      <td className="p-3">
                        {c.used_count}
                        {c.usage_limit ? ` / ${c.usage_limit}` : ''}
                      </td>
                      <td className="p-3">{c.expires_at ? new Date(c.expires_at).toLocaleString() : 'Never'}</td>
                      <td className="p-3 flex flex-wrap gap-1">
                        <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${c.is_active ? 'bg-emerald-100 text-emerald-800' : 'bg-gray-100 text-gray-600'}`}>
                          {c.is_active ? 'Active' : 'Inactive'}
                        </span>
                        {c.is_featured && (
                          <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-brand/10 text-brand">
                            Flash Sale
                          </span>
                        )}
                      </td>
                      <td className="p-3 flex gap-3">
                        <button onClick={() => handleEditCoupon(c)} className="text-purple-600 hover:underline">
                          Edit
                        </button>
                        <button onClick={() => handleDeleteCoupon(c.id)} className="text-red-600 hover:underline">
                          Delete
                        </button>
                      </td>
                    </tr>
                  ))}
                  {coupons.length === 0 && (
                    <tr>
                      <td colSpan={7} className="p-6 text-center text-gray-600">
                        No offers yet - add one above to show it in the shop's "Available Offers".
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}

      {tab === 'collections' && (
        <>
          <form
            onSubmit={handleSubmitCollection}
            className="bg-white rounded-lg shadow p-6 mb-8 grid grid-cols-1 md:grid-cols-3 gap-4"
          >
            <input
              name="title"
              value={collectionForm.title}
              onChange={handleCollectionFormChange}
              placeholder="Title (e.g. Winter Gifting Picks)"
              required
              className="border rounded-lg px-4 py-2"
            />
            <input
              name="slug"
              value={collectionForm.slug}
              onChange={handleCollectionFormChange}
              placeholder="URL slug (optional - auto from title)"
              className="border rounded-lg px-4 py-2"
            />
            <input
              name="display_order"
              type="number"
              value={collectionForm.display_order}
              onChange={handleCollectionFormChange}
              placeholder="Display order (0 = first)"
              className="border rounded-lg px-4 py-2"
            />
            <input
              name="banner_image_url"
              value={collectionForm.banner_image_url}
              onChange={handleCollectionFormChange}
              placeholder="Banner image URL (optional - falls back to first product's photo)"
              className="border rounded-lg px-4 py-2 md:col-span-2"
            />
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                name="is_active"
                checked={collectionForm.is_active}
                onChange={handleCollectionFormChange}
                className="accent-brand w-4 h-4"
              />
              Visible on site
            </label>
            <textarea
              name="description"
              value={collectionForm.description}
              onChange={handleCollectionFormChange}
              placeholder="Short description shown on the collection page"
              className="border rounded-lg px-4 py-2 md:col-span-3"
            />
            <div className="md:col-span-3 flex gap-3">
              <button type="submit" className="btn-primary">
                {collectionForm.id ? 'Update Collection' : 'Add Collection'}
              </button>
              {collectionForm.id && (
                <button type="button" onClick={() => setCollectionForm(EMPTY_COLLECTION_FORM)} className="btn-secondary">
                  Cancel Edit
                </button>
              )}
            </div>
          </form>

          {loading ? (
            <div className="text-center text-gray-600">Loading...</div>
          ) : (
            <div className="space-y-4">
              {collections.length === 0 && (
                <div className="bg-white rounded-lg shadow p-6 text-center text-gray-600">
                  No collections yet - add one above, e.g. a "Winter Gifting Picks" edit.
                </div>
              )}
              {collections.map((c) => (
                <div key={c.id} className="bg-white rounded-lg shadow p-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="font-bold">
                        {c.title}{' '}
                        <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${c.is_active ? 'bg-emerald-100 text-emerald-800' : 'bg-gray-100 text-gray-600'}`}>
                          {c.is_active ? 'Active' : 'Hidden'}
                        </span>
                      </p>
                      <p className="text-xs text-gray-500">
                        /collections/{c.slug} &middot; {c.product_count} product{c.product_count === 1 ? '' : 's'}
                      </p>
                    </div>
                    <div className="flex gap-3 text-sm">
                      <button
                        onClick={() => setExpandedCollectionId(expandedCollectionId === c.id ? null : c.id)}
                        className="text-purple-600 hover:underline"
                      >
                        {expandedCollectionId === c.id ? 'Close' : 'Manage Products'}
                      </button>
                      <button onClick={() => handleEditCollection(c)} className="text-purple-600 hover:underline">
                        Edit
                      </button>
                      <button onClick={() => handleDeleteCollection(c.id)} className="text-red-600 hover:underline">
                        Delete
                      </button>
                    </div>
                  </div>

                  {expandedCollectionId === c.id && (
                    <div className="mt-4 border-t pt-4">
                      <div className="flex flex-wrap gap-3 mb-4">
                        {(expandedCollection?.products || []).map((p) => (
                          <div key={p.id} className="flex items-center gap-2 border rounded-lg px-3 py-2">
                            {p.image_url && (
                              <img src={getImageUrl(p.image_url)} alt={p.name} className="w-8 h-8 object-cover rounded" />
                            )}
                            <span className="text-sm">{p.name}</span>
                            <button
                              onClick={() => handleRemoveProductFromCollection(c.id, p.id)}
                              className="text-red-600 text-xs hover:underline"
                            >
                              Remove
                            </button>
                          </div>
                        ))}
                        {expandedCollection && expandedCollection.products.length === 0 && (
                          <p className="text-sm text-gray-500">No products added yet - search below to add some.</p>
                        )}
                      </div>

                      <form onSubmit={handleSearchProducts} className="flex gap-2 mb-3">
                        <input
                          value={productSearchTerm}
                          onChange={(e) => setProductSearchTerm(e.target.value)}
                          placeholder="Search products by name to add"
                          className="border rounded-lg px-3 py-2 text-sm flex-1"
                        />
                        <button type="submit" className="btn-secondary text-sm">
                          Search
                        </button>
                      </form>
                      {productSearchResults.length > 0 && (
                        <div className="flex flex-wrap gap-3">
                          {productSearchResults.map((p) => (
                            <button
                              key={p.id}
                              onClick={() => handleAddProductToCollection(c.id, p.id)}
                              className="flex items-center gap-2 border rounded-lg px-3 py-2 hover:border-purple-500"
                            >
                              {p.image_url && (
                                <img src={getImageUrl(p.image_url)} alt={p.name} className="w-8 h-8 object-cover rounded" />
                              )}
                              <span className="text-sm">{p.name}</span>
                              <span className="text-xs text-purple-600">+ Add</span>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </>
      )}

      {tab === 'bundles' && (
        <>
          <form
            onSubmit={handleSubmitBundle}
            className="bg-white rounded-lg shadow p-6 mb-8 grid grid-cols-1 md:grid-cols-3 gap-4"
          >
            <input
              name="title"
              value={bundleForm.title}
              onChange={handleBundleFormChange}
              placeholder="Title (e.g. 3-Pair Sock Gift Box)"
              required
              className="border rounded-lg px-4 py-2"
            />
            <input
              name="slug"
              value={bundleForm.slug}
              onChange={handleBundleFormChange}
              placeholder="URL slug (optional - auto from title)"
              className="border rounded-lg px-4 py-2"
            />
            <input
              name="bundle_price"
              type="number"
              step="0.01"
              min="0"
              value={bundleForm.bundle_price}
              onChange={handleBundleFormChange}
              placeholder="Set price in ₹ (what the whole set costs)"
              required
              className="border rounded-lg px-4 py-2"
            />
            <input
              name="display_order"
              type="number"
              value={bundleForm.display_order}
              onChange={handleBundleFormChange}
              placeholder="Display order (0 = first)"
              className="border rounded-lg px-4 py-2"
            />
            <input
              name="banner_image_url"
              value={bundleForm.banner_image_url}
              onChange={handleBundleFormChange}
              placeholder="Banner image URL (optional - falls back to first item's photo)"
              className="border rounded-lg px-4 py-2"
            />
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                name="is_active"
                checked={bundleForm.is_active}
                onChange={handleBundleFormChange}
                className="accent-brand w-4 h-4"
              />
              Visible on site
            </label>
            <textarea
              name="description"
              value={bundleForm.description}
              onChange={handleBundleFormChange}
              placeholder="Short description shown on the gift set page"
              className="border rounded-lg px-4 py-2 md:col-span-3"
            />
            <div className="md:col-span-3 flex gap-3">
              <button type="submit" className="btn-primary">
                {bundleForm.id ? 'Update Gift Set' : 'Add Gift Set'}
              </button>
              {bundleForm.id && (
                <button type="button" onClick={() => setBundleForm(EMPTY_BUNDLE_FORM)} className="btn-secondary">
                  Cancel Edit
                </button>
              )}
            </div>
          </form>

          {loading ? (
            <div className="text-center text-gray-600">Loading...</div>
          ) : (
            <div className="space-y-4">
              {bundles.length === 0 && (
                <div className="bg-white rounded-lg shadow p-6 text-center text-gray-600">
                  No gift sets yet - add one above, e.g. a "3-Pair Sock Gift Box".
                </div>
              )}
              {bundles.map((b) => (
                <div key={b.id} className="bg-white rounded-lg shadow p-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="font-bold">
                        {b.title}{' '}
                        <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${b.is_active ? 'bg-emerald-100 text-emerald-800' : 'bg-gray-100 text-gray-600'}`}>
                          {b.is_active ? 'Active' : 'Hidden'}
                        </span>
                      </p>
                      <p className="text-xs text-gray-500">
                        /gift-sets/{b.slug} &middot; {b.item_count} item{b.item_count === 1 ? '' : 's'} &middot; Set price ₹
                        {b.bundle_price.toFixed(2)}
                        {b.savings_amount > 0 && (
                          <span className="text-emerald-700 font-semibold"> (saves ₹{b.savings_amount.toFixed(2)} vs. ₹{b.regular_total.toFixed(2)})</span>
                        )}
                      </p>
                    </div>
                    <div className="flex gap-3 text-sm">
                      <button
                        onClick={() => setExpandedBundleId(expandedBundleId === b.id ? null : b.id)}
                        className="text-purple-600 hover:underline"
                      >
                        {expandedBundleId === b.id ? 'Close' : 'Manage Items'}
                      </button>
                      <button onClick={() => handleEditBundle(b)} className="text-purple-600 hover:underline">
                        Edit
                      </button>
                      <button onClick={() => handleDeleteBundle(b.id)} className="text-red-600 hover:underline">
                        Delete
                      </button>
                    </div>
                  </div>

                  {expandedBundleId === b.id && (
                    <div className="mt-4 border-t pt-4">
                      <div className="flex flex-wrap gap-3 mb-4">
                        {(expandedBundle?.items || []).map((item) => (
                          <div key={item.product.id} className="flex items-center gap-2 border rounded-lg px-3 py-2">
                            {item.product.image_url && (
                              <img src={getImageUrl(item.product.image_url)} alt={item.product.name} className="w-8 h-8 object-cover rounded" />
                            )}
                            <span className="text-sm">{item.product.name} &times; {item.quantity}</span>
                            <button
                              onClick={() => handleRemoveProductFromBundle(b.id, item.product.id)}
                              className="text-red-600 text-xs hover:underline"
                            >
                              Remove
                            </button>
                          </div>
                        ))}
                        {expandedBundle && expandedBundle.items.length === 0 && (
                          <p className="text-sm text-gray-500">No items added yet - search below to add some.</p>
                        )}
                      </div>

                      <form onSubmit={handleSearchProducts} className="flex gap-2 mb-3">
                        <input
                          value={productSearchTerm}
                          onChange={(e) => setProductSearchTerm(e.target.value)}
                          placeholder="Search products by name to add"
                          className="border rounded-lg px-3 py-2 text-sm flex-1"
                        />
                        <input
                          type="number"
                          min="1"
                          value={bundleAddQty}
                          onChange={(e) => setBundleAddQty(e.target.value)}
                          className="border rounded-lg px-3 py-2 text-sm w-20"
                          title="Quantity to add"
                        />
                        <button type="submit" className="btn-secondary text-sm">
                          Search
                        </button>
                      </form>
                      {productSearchResults.length > 0 && (
                        <div className="flex flex-wrap gap-3">
                          {productSearchResults.map((p) => (
                            <button
                              key={p.id}
                              onClick={() => handleAddProductToBundle(b.id, p.id)}
                              className="flex items-center gap-2 border rounded-lg px-3 py-2 hover:border-purple-500"
                            >
                              {p.image_url && (
                                <img src={getImageUrl(p.image_url)} alt={p.name} className="w-8 h-8 object-cover rounded" />
                              )}
                              <span className="text-sm">{p.name}</span>
                              <span className="text-xs text-purple-600">+ Add &times;{bundleAddQty || 1}</span>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
};

export default AdminDashboard;

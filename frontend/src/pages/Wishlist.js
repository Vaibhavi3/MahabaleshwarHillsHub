import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useSelector, useDispatch } from 'react-redux';
import { setWishlistItems, mapWishlistResponse } from '../features/wishlistSlice';
import { addToCart } from '../features/cartSlice';
import { openCartDrawer } from '../features/uiSlice';
import api, { getImageUrl } from '../api/axiosConfig';
import ProductImage from '../components/ProductImage';
import { FiTrash2, FiShoppingBag, FiTrendingDown, FiPlus, FiFolder, FiMoreVertical, FiX, FiEdit2 } from 'react-icons/fi';
import toast from 'react-hot-toast';
import ShareWishlistCard from '../components/ShareWishlistCard';

const MAX_LIST_NAME = 60;

// A small dropdown on each wishlist card for moving the item between the
// shopper's named lists, inspired by Myntra's wishlist collections.
const MoveToListMenu = ({ item, collections, onMove, onCreateAndMove }) => {
  const [open, setOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [newName, setNewName] = useState('');
  const menuRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    const onClickOutside = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setOpen(false);
        setCreating(false);
        setNewName('');
      }
    };
    document.addEventListener('mousedown', onClickOutside);
    return () => document.removeEventListener('mousedown', onClickOutside);
  }, [open]);

  const handleCreate = async (e) => {
    e.preventDefault();
    const name = newName.trim();
    if (!name) return;
    await onCreateAndMove(item, name);
    setCreating(false);
    setNewName('');
    setOpen(false);
  };

  return (
    <div className="relative" ref={menuRef}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="px-3 border border-gray-300 text-ink hover:border-ink transition-colors h-full flex items-center"
        title="Move to a list"
        aria-label="Move to a list"
      >
        <FiMoreVertical size={14} />
      </button>
      {open && (
        <div className="absolute bottom-full right-0 mb-1 w-48 bg-white border border-gray-200 rounded shadow-lg z-20 py-1">
          <p className="px-3 py-1.5 text-[11px] font-bold text-muted uppercase">Move to list</p>
          <button
            type="button"
            onClick={() => {
              onMove(item, null);
              setOpen(false);
            }}
            className={`w-full text-left px-3 py-1.5 text-sm hover:bg-surface ${
              !item.collectionId ? 'text-brand font-semibold' : 'text-ink'
            }`}
          >
            All Items
          </button>
          {collections.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => {
                onMove(item, c.id);
                setOpen(false);
              }}
              className={`w-full text-left px-3 py-1.5 text-sm hover:bg-surface truncate ${
                item.collectionId === c.id ? 'text-brand font-semibold' : 'text-ink'
              }`}
            >
              {c.name}
            </button>
          ))}
          <div className="border-t border-gray-100 mt-1 pt-1">
            {creating ? (
              <form onSubmit={handleCreate} className="px-3 py-1.5 flex gap-1.5">
                <input
                  autoFocus
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  maxLength={MAX_LIST_NAME}
                  placeholder="List name"
                  className="flex-1 min-w-0 border border-gray-300 rounded px-2 py-1 text-xs"
                />
                <button type="submit" className="text-brand text-xs font-bold uppercase shrink-0">
                  Add
                </button>
              </form>
            ) : (
              <button
                type="button"
                onClick={() => setCreating(true)}
                className="w-full text-left px-3 py-1.5 text-sm text-brand font-semibold flex items-center gap-1.5"
              >
                <FiPlus size={13} /> New list
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

const CollectionsBar = ({ collections, activeId, onSelect, onCreate, onRename, onDelete }) => {
  const [creating, setCreating] = useState(false);
  const [newName, setNewName] = useState('');
  const [editingId, setEditingId] = useState(null);
  const [editName, setEditName] = useState('');

  const handleCreate = async (e) => {
    e.preventDefault();
    const name = newName.trim();
    if (!name) return;
    await onCreate(name);
    setNewName('');
    setCreating(false);
  };

  const startEdit = (c) => {
    setEditingId(c.id);
    setEditName(c.name);
  };

  const submitEdit = async (e) => {
    e.preventDefault();
    const name = editName.trim();
    if (!name) return;
    await onRename(editingId, name);
    setEditingId(null);
  };

  return (
    <div className="flex items-center gap-2 flex-wrap mb-6">
      <button
        type="button"
        onClick={() => onSelect(null)}
        className={`filter-chip ${activeId === null ? 'filter-chip-active' : 'filter-chip-inactive'}`}
      >
        All Items
      </button>
      {collections.map((c) =>
        editingId === c.id ? (
          <form key={c.id} onSubmit={submitEdit} className="flex items-center gap-1">
            <input
              autoFocus
              value={editName}
              onChange={(e) => setEditName(e.target.value)}
              maxLength={MAX_LIST_NAME}
              className="border border-gray-300 rounded-full px-3 py-1.5 text-xs w-32"
            />
            <button type="submit" className="text-brand text-xs font-bold uppercase">
              Save
            </button>
            <button type="button" onClick={() => setEditingId(null)} className="text-muted">
              <FiX size={14} />
            </button>
          </form>
        ) : (
          <div key={c.id} className="group relative">
            <button
              type="button"
              onClick={() => onSelect(c.id)}
              className={`filter-chip flex items-center gap-1.5 ${
                activeId === c.id ? 'filter-chip-active' : 'filter-chip-inactive'
              }`}
            >
              <FiFolder size={12} />
              {c.name}
              <span className={activeId === c.id ? 'text-white/80' : 'text-muted'}>({c.item_count})</span>
            </button>
            <span className="absolute -top-1.5 -right-1.5 hidden group-hover:flex gap-0.5">
              <button
                type="button"
                onClick={() => startEdit(c)}
                title="Rename list"
                className="w-5 h-5 rounded-full bg-white border border-gray-300 flex items-center justify-center text-muted hover:text-ink"
              >
                <FiEdit2 size={9} />
              </button>
              <button
                type="button"
                onClick={() => onDelete(c)}
                title="Delete list"
                className="w-5 h-5 rounded-full bg-white border border-gray-300 flex items-center justify-center text-muted hover:text-red-600"
              >
                <FiX size={10} />
              </button>
            </span>
          </div>
        )
      )}
      {creating ? (
        <form onSubmit={handleCreate} className="flex items-center gap-1">
          <input
            autoFocus
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            maxLength={MAX_LIST_NAME}
            placeholder="List name"
            className="border border-gray-300 rounded-full px-3 py-1.5 text-xs w-32"
          />
          <button type="submit" className="text-brand text-xs font-bold uppercase">
            Add
          </button>
          <button type="button" onClick={() => setCreating(false)} className="text-muted">
            <FiX size={14} />
          </button>
        </form>
      ) : (
        <button
          type="button"
          onClick={() => setCreating(true)}
          className="filter-chip filter-chip-inactive flex items-center gap-1.5"
        >
          <FiPlus size={12} /> New List
        </button>
      )}
    </div>
  );
};

const Wishlist = () => {
  const { items } = useSelector((state) => state.wishlist);
  const { token } = useSelector((state) => state.auth);
  const dispatch = useDispatch();
  const [collections, setCollections] = useState([]);
  const [activeCollectionId, setActiveCollectionId] = useState(null);

  useEffect(() => {
    if (!token) return;
    api
      .getWishlistCollections()
      .then((res) => setCollections(res.data))
      .catch(() => {});
  }, [token]);

  const refreshCollections = async () => {
    try {
      const res = await api.getWishlistCollections();
      setCollections(res.data);
    } catch {
      // Non-fatal - the collections bar just won't reflect the latest counts until next load.
    }
  };

  const handleRemove = async (productId) => {
    try {
      const response = await api.removeFromWishlistApi(productId);
      dispatch(setWishlistItems(mapWishlistResponse(response.data)));
      refreshCollections();
    } catch (error) {
      toast.error('Could not remove item. Please try again.');
    }
  };

  const handleMoveToBag = (item) => {
    dispatch(addToCart({ ...item, quantity: 1 }));
    handleRemove(item.id);
    dispatch(openCartDrawer());
  };

  const applyWishlistItem = (updatedEntry) => {
    const next = items.map((it) =>
      it.id === updatedEntry.product.id ? { ...it, collectionId: updatedEntry.collection_id ?? null } : it
    );
    dispatch(setWishlistItems(next));
  };

  const handleMove = async (item, collectionId) => {
    try {
      const res = await api.moveWishlistItemToList(item.id, collectionId);
      applyWishlistItem(res.data);
      refreshCollections();
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Could not move this item');
    }
  };

  const handleCreateCollection = async (name) => {
    try {
      const res = await api.createWishlistCollection(name);
      setCollections((prev) => [...prev, res.data]);
      toast.success(`List "${res.data.name}" created`);
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Could not create list');
    }
  };

  const handleCreateAndMove = async (item, name) => {
    try {
      const created = await api.createWishlistCollection(name);
      setCollections((prev) => [...prev, created.data]);
      await handleMove(item, created.data.id);
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Could not create list');
    }
  };

  const handleRenameCollection = async (collectionId, name) => {
    try {
      const res = await api.renameWishlistCollection(collectionId, name);
      setCollections((prev) => prev.map((c) => (c.id === collectionId ? res.data : c)));
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Could not rename list');
    }
  };

  const handleDeleteCollection = async (collection) => {
    if (!window.confirm(`Delete "${collection.name}"? Items in it move back to All Items.`)) return;
    try {
      const res = await api.deleteWishlistCollection(collection.id);
      setCollections(res.data);
      if (activeCollectionId === collection.id) setActiveCollectionId(null);
      dispatch(
        setWishlistItems(
          items.map((it) => (it.collectionId === collection.id ? { ...it, collectionId: null } : it))
        )
      );
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Could not delete list');
    }
  };

  if (items.length === 0) {
    return (
      <div className="container mx-auto px-4 py-16 text-center">
        <h1 className="text-2xl font-extrabold text-ink mb-4">Your wishlist is empty</h1>
        <p className="text-muted mb-6">Tap the heart on any product to save it here.</p>
        <Link to="/products" className="btn-primary">
          Continue Shopping
        </Link>
      </div>
    );
  }

  const visibleItems = activeCollectionId === null ? items : items.filter((it) => it.collectionId === activeCollectionId);

  return (
    <div className="container mx-auto px-4 py-8">
      <h1 className="text-2xl font-extrabold text-ink mb-6">
        My Wishlist <span className="text-muted font-normal text-base">({items.length})</span>
      </h1>
      {token && <ShareWishlistCard />}

      {token && (
        <CollectionsBar
          collections={collections}
          activeId={activeCollectionId}
          onSelect={setActiveCollectionId}
          onCreate={handleCreateCollection}
          onRename={handleRenameCollection}
          onDelete={handleDeleteCollection}
        />
      )}

      {visibleItems.length === 0 ? (
        <p className="text-muted text-sm py-8">No items in this list yet - move some over from All Items.</p>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-x-4 gap-y-8 items-start">
          {visibleItems.map((item) => {
            const droppedBy =
              item.priceAtAdd && item.priceAtAdd > item.price ? item.priceAtAdd - item.price : 0;
            return (
              <div key={item.id} className="bg-white">
                <Link to={`/products/${item.id}`} className="block relative bg-surface overflow-hidden mb-3">
                  <ProductImage
                    src={item.image_url}
                    alt={item.name}
                    placeholder="https://via.placeholder.com/300x400"
                    className="w-full h-auto block"
                  />
                  {droppedBy > 0 && (
                    <span className="absolute top-2 left-2 flex items-center gap-1 bg-emerald-700 text-white text-[11px] font-bold px-2 py-0.5 rounded">
                      <FiTrendingDown size={12} /> Price Dropped
                    </span>
                  )}
                </Link>
                <p className="text-sm text-ink font-semibold truncate mb-1">{item.name}</p>
                {droppedBy > 0 ? (
                  <p className="text-sm mb-3">
                    <span className="font-bold text-emerald-700">₹{item.price}</span>{' '}
                    <span className="text-muted line-through">₹{item.priceAtAdd}</span>{' '}
                    <span className="text-emerald-700 font-semibold">(save ₹{droppedBy})</span>
                  </p>
                ) : (
                  <p className="text-sm font-bold text-ink mb-3">₹{item.price}</p>
                )}
                <div className="flex gap-2">
                  <button
                    onClick={() => handleMoveToBag(item)}
                    className="flex-1 flex items-center justify-center gap-1.5 bg-ink text-white text-xs font-bold uppercase tracking-wide py-2 hover:bg-black transition-colors"
                  >
                    <FiShoppingBag size={14} /> Add to Bag
                  </button>
                  {token && (
                    <MoveToListMenu
                      item={item}
                      collections={collections}
                      onMove={handleMove}
                      onCreateAndMove={handleCreateAndMove}
                    />
                  )}
                  <button
                    onClick={() => handleRemove(item.id)}
                    className="px-3 border border-gray-300 text-ink hover:border-ink transition-colors"
                    title="Remove from wishlist"
                  >
                    <FiTrash2 size={14} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default Wishlist;

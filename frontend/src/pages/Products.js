import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { useSearchParams } from 'react-router-dom';
import api from '../api/axiosConfig';
import ProductCard from '../components/ProductCard';
import { ProductGridSkeleton } from '../components/ProductCardSkeleton';
import { FiFilter, FiX, FiChevronDown, FiSearch, FiPackage, FiLoader } from 'react-icons/fi';
import toast from 'react-hot-toast';
import { SOCK_SUBCATEGORIES } from '../constants/sockSubcategories';
import FlashSaleBanner from '../components/FlashSaleBanner';

const PAGE_SIZE = 24;

const CATEGORY_LABELS = {
  socks: 'Home Socks',
  slidders: 'Home Slidders',
  bags: 'Handmade Bags',
};

const PRICE_BUCKETS = [
  { key: 'under-500', label: 'Under ₹500', test: (p) => p < 500 },
  { key: '500-1000', label: '₹500 - ₹1000', test: (p) => p >= 500 && p <= 1000 },
  { key: '1000-1500', label: '₹1000 - ₹1500', test: (p) => p > 1000 && p <= 1500 },
  { key: 'above-1500', label: 'Above ₹1500', test: (p) => p > 1500 },
];

const SORT_OPTIONS = [
  { key: 'recommended', label: 'Recommended' },
  { key: 'price-asc', label: 'Price: Low to High' },
  { key: 'price-desc', label: 'Price: High to Low' },
  { key: 'rating', label: 'Customer Rating' },
  { key: 'newest', label: "What's New" },
];

const primaryColor = (colorStr) => (colorStr || '').split(/[,&/]/)[0].trim();

const Products = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const [categories, setCategories] = useState([]);
  const [selectedCategory, setSelectedCategory] = useState(searchParams.get('category') || '');
  const [selectedSubcategory, setSelectedSubcategory] = useState(searchParams.get('subcategory') || '');
  const [selectedPriceBuckets, setSelectedPriceBuckets] = useState([]);
  const [selectedColors, setSelectedColors] = useState([]);
  const [sortBy, setSortBy] = useState('recommended');
  const [loading, setLoading] = useState(true);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  const searchQuery = searchParams.get('q') || '';

  // Search results: one full fetch, filtered/sorted in the browser - search
  // result sets are small, so this doesn't carry the same payload cost the
  // category/browse grid used to.
  const [searchResults, setSearchResults] = useState([]);

  // Browse mode (no search query): paginated, server-filtered/sorted, like
  // Myntra/Nykaa/Ajio's catalogue grids - the page downloads one screen's
  // worth of products at a time instead of the whole category.
  const [browseItems, setBrowseItems] = useState([]);
  const [browseTotal, setBrowseTotal] = useState(0);
  const [colorFacets, setColorFacets] = useState([]);
  const [loadingMore, setLoadingMore] = useState(false);

  useEffect(() => {
    setSelectedCategory(searchParams.get('category') || '');
    setSelectedSubcategory(searchParams.get('subcategory') || '');
  }, [searchParams]);

  useEffect(() => {
    api
      .getCategories()
      .then((res) => setCategories(res.data.categories))
      .catch(() => {});
  }, []);

  // Search mode.
  useEffect(() => {
    if (!searchQuery) return;
    let cancelled = false;
    setLoading(true);
    api
      .searchProducts(searchQuery)
      .then((res) => {
        if (cancelled) return;
        setSearchResults(res.data);
        // Log the search once it actually lands on a results page (not on
        // every keystroke of the header's live-suggestion dropdown), so
        // "Trending Searches" reflects real, submitted searches. Never
        // lets a logging failure affect the results the shopper sees.
        api.logSearchQuery(searchQuery).catch(() => {});
      })
      .catch(() => {
        if (!cancelled) toast.error('Failed to load products');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [searchQuery]);

  // Browse mode: refetch page 1 whenever the active category/filters/sort
  // change.
  useEffect(() => {
    if (searchQuery) return;
    let cancelled = false;
    setLoading(true);
    setBrowseItems([]);
    api
      .browseProducts({
        category: selectedCategory,
        subcategory: selectedSubcategory,
        priceBuckets: selectedPriceBuckets,
        colors: selectedColors,
        sort: sortBy,
        skip: 0,
        limit: PAGE_SIZE,
      })
      .then((res) => {
        if (cancelled) return;
        setBrowseItems(res.data.items);
        setBrowseTotal(res.data.total);
      })
      .catch(() => {
        if (!cancelled) toast.error('Failed to load products');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [searchQuery, selectedCategory, selectedSubcategory, selectedPriceBuckets, selectedColors, sortBy]);

  // Colour filter chips for the current category - fetched independently of
  // the price/colour filters themselves, so picking one colour never makes
  // the others disappear from the panel.
  useEffect(() => {
    if (searchQuery) return;
    let cancelled = false;
    api
      .getProductFacets(selectedCategory, selectedSubcategory)
      .then((res) => {
        if (!cancelled) setColorFacets(res.data.colors);
      })
      .catch(() => {
        if (!cancelled) setColorFacets([]);
      });
    return () => {
      cancelled = true;
    };
  }, [searchQuery, selectedCategory, selectedSubcategory]);

  const loadMore = useCallback(async () => {
    if (loadingMore || browseItems.length >= browseTotal) return;
    setLoadingMore(true);
    try {
      const res = await api.browseProducts({
        category: selectedCategory,
        subcategory: selectedSubcategory,
        priceBuckets: selectedPriceBuckets,
        colors: selectedColors,
        sort: sortBy,
        skip: browseItems.length,
        limit: PAGE_SIZE,
      });
      setBrowseItems((prev) => [...prev, ...res.data.items]);
      setBrowseTotal(res.data.total);
    } catch (error) {
      toast.error('Failed to load more products');
    } finally {
      setLoadingMore(false);
    }
  }, [loadingMore, browseItems.length, browseTotal, selectedCategory, selectedSubcategory, selectedPriceBuckets, selectedColors, sortBy]);

  // Infinite scroll, like Myntra/Ajio's app feed: the next page loads once a
  // sentinel below the grid comes near the viewport. The "Load More" button
  // rendered next to that sentinel stays as a visible, accessible fallback.
  const sentinelRef = useRef(null);
  useEffect(() => {
    if (searchQuery || !sentinelRef.current) return;
    const node = sentinelRef.current;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting) loadMore();
      },
      { rootMargin: '400px' }
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [searchQuery, loadMore]);

  const handleCategoryChange = (slug) => {
    setSelectedCategory(slug);
    setSelectedSubcategory('');
    const params = {};
    if (slug) params.category = slug;
    setSearchParams(params);
  };

  const handleSubcategoryChange = (slug) => {
    const next = selectedSubcategory === slug ? '' : slug;
    setSelectedSubcategory(next);
    const params = { category: 'socks' };
    if (next) params.subcategory = next;
    setSearchParams(params);
  };

  const togglePriceBucket = (key) => {
    setSelectedPriceBuckets((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
    );
  };

  const toggleColor = (color) => {
    setSelectedColors((prev) =>
      prev.includes(color) ? prev.filter((c) => c !== color) : [...prev, color]
    );
  };

  // Search mode only: price/colour filter + sort + family-dedupe applied in
  // the browser, over the one full search fetch (search result sets are
  // small, so this doesn't carry the browse grid's payload problem).
  const filteredSearchResults = useMemo(() => {
    let list = [...searchResults];

    if (selectedPriceBuckets.length > 0) {
      const buckets = PRICE_BUCKETS.filter((b) => selectedPriceBuckets.includes(b.key));
      list = list.filter((p) => buckets.some((b) => b.test(p.price)));
    }

    if (selectedColors.length > 0) {
      list = list.filter((p) => selectedColors.includes(primaryColor(p.color)));
    }

    switch (sortBy) {
      case 'price-asc':
        list.sort((a, b) => a.price - b.price);
        break;
      case 'price-desc':
        list.sort((a, b) => b.price - a.price);
        break;
      case 'rating':
        list.sort((a, b) => (b.rating || 0) - (a.rating || 0));
        break;
      case 'newest':
        list.sort((a, b) => b.id - a.id);
        break;
      default:
        break;
    }

    const seen = new Set();
    return list.filter((p) => {
      const key = p.parent_sku || `id-${p.id}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }, [searchResults, selectedPriceBuckets, selectedColors, sortBy]);

  const displayedProducts = searchQuery ? filteredSearchResults : browseItems;
  const itemsCount = searchQuery ? filteredSearchResults.length : browseTotal;
  const hasMore = !searchQuery && browseItems.length < browseTotal;

  // Colour filter chip options: real counts from the server in browse mode,
  // a simple derived list (no counts) in search mode.
  const colorOptions = useMemo(() => {
    if (!searchQuery) return colorFacets;
    const set = new Set();
    searchResults.forEach((p) => {
      const c = primaryColor(p.color);
      if (c) set.add(c);
    });
    return Array.from(set)
      .sort()
      .map((name) => ({ name, count: null }));
  }, [searchQuery, searchResults, colorFacets]);

  const getColourCount = (product) => {
    if (!searchQuery) return product.variant_count || 0;
    if (!product.parent_sku) return 0;
    return searchResults.filter((p) => p.parent_sku === product.parent_sku).length;
  };

  // Every colour variant of each product family that's actually loaded
  // right now (no extra requests, so a family only gets swatches once
  // more than one of its colours has been fetched) - lets ProductCard
  // show in-grid colour swatches, inspired by Myntra/Ajio/Nykaa.
  const variantsByFamily = useMemo(() => {
    const map = {};
    displayedProducts.forEach((p) => {
      const key = p.parent_sku || `id-${p.id}`;
      (map[key] = map[key] || []).push(p);
    });
    Object.values(map).forEach((arr) => arr.sort((a, b) => a.id - b.id));
    return map;
  }, [displayedProducts]);

  const clearFilters = () => {
    setSelectedPriceBuckets([]);
    setSelectedColors([]);
  };

  const activeFilterCount = selectedPriceBuckets.length + selectedColors.length;

  const FilterPanel = () => (
    <div className="space-y-8">
      <div>
        <h3 className="font-bold text-ink uppercase text-sm mb-3 tracking-wide">Category</h3>
        <div className="space-y-2">
          <button
            onClick={() => handleCategoryChange('')}
            className={`block text-sm w-full text-left ${
              !selectedCategory ? 'text-brand font-bold' : 'text-ink hover:text-brand'
            }`}
          >
            All Categories
          </button>
          {categories.map((cat) => (
            <button
              key={cat}
              onClick={() => handleCategoryChange(cat)}
              className={`block text-sm w-full text-left ${
                selectedCategory === cat ? 'text-brand font-bold' : 'text-ink hover:text-brand'
              }`}
            >
              {CATEGORY_LABELS[cat] || cat}
            </button>
          ))}
        </div>
      </div>

      {selectedCategory === 'socks' && (
        <div>
          <h3 className="font-bold text-ink uppercase text-sm mb-3 tracking-wide">Sock Type</h3>
          <div className="space-y-2">
            {SOCK_SUBCATEGORIES.map((sub) => (
              <button
                key={sub.slug}
                onClick={() => handleSubcategoryChange(sub.slug)}
                className={`block text-sm w-full text-left ${
                  selectedSubcategory === sub.slug ? 'text-brand font-bold' : 'text-ink hover:text-brand'
                }`}
              >
                {sub.label}
              </button>
            ))}
          </div>
        </div>
      )}

      <div>
        <h3 className="font-bold text-ink uppercase text-sm mb-3 tracking-wide">Price</h3>
        <div className="space-y-2">
          {PRICE_BUCKETS.map((bucket) => (
            <label key={bucket.key} className="flex items-center gap-2 text-sm cursor-pointer">
              <input
                type="checkbox"
                checked={selectedPriceBuckets.includes(bucket.key)}
                onChange={() => togglePriceBucket(bucket.key)}
                className="accent-brand w-4 h-4"
              />
              <span className="text-ink">{bucket.label}</span>
            </label>
          ))}
        </div>
      </div>

      {colorOptions.length > 0 && (
        <div>
          <h3 className="font-bold text-ink uppercase text-sm mb-3 tracking-wide">Colour</h3>
          <div className="flex flex-wrap gap-2">
            {colorOptions.map(({ name, count }) => (
              <button
                key={name}
                onClick={() => toggleColor(name)}
                className={`filter-chip ${
                  selectedColors.includes(name) ? 'filter-chip-active' : 'filter-chip-inactive'
                }`}
              >
                {name}
                {count != null && <span className="opacity-70"> ({count})</span>}
              </button>
            ))}
          </div>
        </div>
      )}

      {activeFilterCount > 0 && (
        <button onClick={clearFilters} className="text-brand text-sm font-semibold uppercase hover:underline">
          Clear Filters
        </button>
      )}
    </div>
  );

  return (
    <div className="container mx-auto px-4 py-6">
      <FlashSaleBanner className="mb-6" />
      <div className="mb-6">
        <p className="text-xs text-muted uppercase tracking-wide mb-1">
          Home {selectedCategory && `/ ${CATEGORY_LABELS[selectedCategory] || selectedCategory}`}
          {selectedSubcategory && ` / ${SOCK_SUBCATEGORIES.find((s) => s.slug === selectedSubcategory)?.label || selectedSubcategory}`}
        </p>
        <h1 className="text-2xl font-extrabold text-ink">
          {searchQuery
            ? `Results for "${searchQuery}"`
            : selectedSubcategory
            ? SOCK_SUBCATEGORIES.find((s) => s.slug === selectedSubcategory)?.label || selectedSubcategory
            : selectedCategory
            ? CATEGORY_LABELS[selectedCategory] || selectedCategory
            : 'All Products'}
        </h1>
      </div>

      {selectedCategory === 'socks' && !searchQuery && (
        <div className="flex items-center gap-2.5 bg-brand-light/20 border border-brand-light rounded-lg px-4 py-3 mb-6">
          <FiPackage className="text-brand shrink-0" />
          <p className="text-sm text-ink">
            <span className="font-bold">Mix &amp; Match Socks:</span> buy any 2+ for 10% off, or 4+ for 15%
            off - discount applies automatically in your cart, no code needed.
          </p>
        </div>
      )}

      <div className="flex items-center justify-between border-y border-gray-200 py-3 mb-6">
        <button
          onClick={() => setMobileFiltersOpen(true)}
          className="lg:hidden flex items-center gap-2 text-sm font-bold uppercase text-ink"
        >
          <FiFilter /> Filters {activeFilterCount > 0 && `(${activeFilterCount})`}
        </button>
        <span className="hidden lg:block text-sm text-muted font-semibold">
          {itemsCount} Items
        </span>
        <div className="relative">
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            className="appearance-none bg-transparent text-sm font-bold uppercase text-ink pr-6 cursor-pointer outline-none"
          >
            {SORT_OPTIONS.map((opt) => (
              <option key={opt.key} value={opt.key}>
                Sort: {opt.label}
              </option>
            ))}
          </select>
          <FiChevronDown className="absolute right-0 top-1 pointer-events-none text-ink" />
        </div>
      </div>

      <div className="flex gap-8">
        <aside className="hidden lg:block w-56 shrink-0">
          <FilterPanel />
        </aside>

        <div className="flex-1">
          {loading ? (
            <ProductGridSkeleton count={8} />
          ) : displayedProducts.length === 0 ? (
            <div className="flex flex-col items-center text-center py-16 px-4">
              <div className="w-14 h-14 rounded-full bg-surface flex items-center justify-center mb-4">
                <FiSearch className="text-muted" size={24} />
              </div>
              {searchQuery ? (
                <>
                  <p className="font-bold text-ink mb-1">No results for &ldquo;{searchQuery}&rdquo;</p>
                  <p className="text-sm text-muted mb-5 max-w-sm">
                    Try a different search term, or check the spelling. You can also browse our categories below.
                  </p>
                </>
              ) : (
                <>
                  <p className="font-bold text-ink mb-1">No products match these filters</p>
                  <p className="text-sm text-muted mb-5 max-w-sm">
                    Try removing a filter to see more results.
                  </p>
                </>
              )}
              <div className="flex flex-wrap items-center justify-center gap-3">
                {(searchQuery || activeFilterCount > 0) && (
                  <button
                    onClick={() => {
                      clearFilters();
                      setSearchParams(selectedCategory ? { category: selectedCategory } : {});
                    }}
                    className="btn-secondary"
                  >
                    Clear {searchQuery ? 'Search' : 'Filters'}
                  </button>
                )}
                <button onClick={() => handleCategoryChange('')} className="btn-primary">
                  Browse All Products
                </button>
              </div>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-x-4 gap-y-8 items-start">
                {displayedProducts.map((product) => (
                  <ProductCard
                    key={product.id}
                    product={product}
                    colourCount={getColourCount(product)}
                    variants={variantsByFamily[product.parent_sku || `id-${product.id}`] || []}
                  />
                ))}
              </div>

              {!searchQuery && (
                <div ref={sentinelRef} className="flex flex-col items-center py-10">
                  {loadingMore ? (
                    <FiLoader className="animate-spin text-brand" size={22} />
                  ) : hasMore ? (
                    <button onClick={loadMore} className="btn-secondary">
                      Load More
                    </button>
                  ) : browseItems.length > 0 ? (
                    <p className="text-sm text-muted">You&apos;ve seen all {browseTotal} items</p>
                  ) : null}
                </div>
              )}
            </>

          )}
        </div>
      </div>

      {mobileFiltersOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-black/40" onClick={() => setMobileFiltersOpen(false)} />
          <div className="absolute right-0 top-0 bottom-0 w-80 max-w-full bg-white p-5 overflow-y-auto">
            <div className="flex items-center justify-between mb-6">
              <h2 className="font-extrabold text-lg">Filters</h2>
              <button onClick={() => setMobileFiltersOpen(false)}>
                <FiX size={22} />
              </button>
            </div>
            <FilterPanel />
            <button
              onClick={() => setMobileFiltersOpen(false)}
              className="btn-primary w-full mt-8"
            >
              Apply
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default Products;

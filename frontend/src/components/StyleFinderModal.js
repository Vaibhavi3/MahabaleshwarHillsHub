import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { FiCompass, FiX, FiChevronLeft } from 'react-icons/fi';
import api from '../api/axiosConfig';
import { updateUserInfo } from '../features/authSlice';
import ProductCard from './ProductCard';
import { ProductGridSkeleton } from './ProductCardSkeleton';

const CATEGORY_LABELS = {
  socks: 'Home Socks',
  slidders: 'Home Slidders',
  bags: 'Handmade Bags',
};

const VIBE_OPTIONS = [
  { key: 'playful', label: 'Playful & Cute', detail: 'Animal faces, fun prints' },
  { key: 'elegant', label: 'Elegant & Classic', detail: 'Bows, embroidery, patterns' },
  { key: 'cozy', label: 'Simple & Cozy', detail: 'Plain, plush, solid colours' },
  { key: '', label: 'Surprise Me', detail: 'Show every vibe' },
];

const BUDGET_OPTIONS = [
  { key: 'under-500', label: 'Under ₹500', min: null, max: 499 },
  { key: '500-1000', label: '₹500 - ₹1000', min: 500, max: 1000 },
  { key: '1000-1500', label: '₹1000 - ₹1500', min: 1000, max: 1500 },
  { key: 'above-1500', label: 'Above ₹1500', min: 1500, max: null },
  { key: '', label: 'Any Budget', min: null, max: null },
];

// Guided quiz that narrows this store's small catalogue down to a few
// picks through a handful of quick taps, inspired by Myntra's "My
// Stylist"/Maya and Nykaa's "Muse" AI stylists - both guide a shopper
// from a broad browse to specific products via short, conversational
// Q&A. Nothing here is AI-generated or claims to be: every answer maps
// to a real filter (category/subcategory/price) or the plain keyword
// "vibe" tagger in the backend (see app/utils/style_finder.py), run over
// the catalogue's own names and image filenames.
const StyleFinderModal = ({ onClose }) => {
  const dispatch = useDispatch();
  const { user } = useSelector((state) => state.auth);
  const [categories, setCategories] = useState([]);
  const [stepIndex, setStepIndex] = useState(0);
  const [category, setCategory] = useState(undefined);
  const [subcategory, setSubcategory] = useState(undefined);
  const [vibe, setVibe] = useState(undefined);
  const [results, setResults] = useState(null);
  const [exact, setExact] = useState(true);
  const [loadingResults, setLoadingResults] = useState(false);

  useEffect(() => {
    api
      .getCategories()
      .then(({ data }) => setCategories(data.categories || []))
      .catch(() => setCategories([]));
  }, []);

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKeyDown);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [onClose]);

  const needsRecipientStep = category === 'socks';

  const steps = useMemo(() => {
    const s = ['category'];
    if (needsRecipientStep) s.push('recipient');
    s.push('vibe', 'budget', 'results');
    return s;
  }, [needsRecipientStep]);

  const currentStep = steps[stepIndex];

  const runSearch = async (finalVibe, finalSubcategory, finalBudget) => {
    setLoadingResults(true);
    const budget = finalBudget;
    try {
      const { data } = await api.styleFinder({
        category: category || undefined,
        subcategory: finalSubcategory || undefined,
        vibe: finalVibe || undefined,
        min_price: budget?.min ?? undefined,
        max_price: budget?.max ?? undefined,
        limit: 9,
      });
      setResults(data.products || []);
      setExact(data.exact !== false);

      if (user && finalVibe) {
        api
          .updateProfile(user.id, { preferred_vibe: finalVibe })
          .then(({ data: updated }) => dispatch(updateUserInfo(updated)))
          .catch(() => {});
      }
    } catch {
      setResults([]);
      setExact(true);
    } finally {
      setLoadingResults(false);
    }
  };

  const goNext = () => setStepIndex((i) => Math.min(i + 1, steps.length - 1));
  const goBack = () => setStepIndex((i) => Math.max(i - 1, 0));

  const chooseCategory = (slug) => {
    setCategory(slug);
    setSubcategory(undefined);
    goNext();
  };

  const chooseRecipient = (sub) => {
    setSubcategory(sub);
    goNext();
  };

  const chooseVibe = (v) => {
    setVibe(v);
    goNext();
  };

  const chooseBudget = (key) => {
    setStepIndex((i) => i + 1);
    const budget = BUDGET_OPTIONS.find((b) => b.key === key);
    runSearch(vibe, subcategory, budget);
  };

  const restart = () => {
    setStepIndex(0);
    setCategory(undefined);
    setSubcategory(undefined);
    setVibe(undefined);
    setResults(null);
    setExact(true);
  };

  const QuizOption = ({ onClick, label, detail }) => (
    <button
      onClick={onClick}
      className="w-full text-left px-5 py-4 rounded-lg border border-gray-200 hover:border-brand hover:bg-brand/5 transition-colors"
    >
      <span className="block font-bold text-ink">{label}</span>
      {detail && <span className="block text-xs text-muted mt-0.5">{detail}</span>}
    </button>
  );

  const stepsForProgress = steps.filter((s) => s !== 'results');
  const progressIndex = Math.min(stepIndex, stepsForProgress.length);

  return createPortal(
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Style Finder"
      onClick={onClose}
    >
      <div className="absolute inset-0 bg-black/50" />

      <div
        className="relative bg-white rounded-lg shadow-xl w-full max-w-xl max-h-[85vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200 sticky top-0 bg-white z-10">
          <h2 className="font-extrabold text-ink flex items-center gap-2">
            {stepIndex > 0 && currentStep !== 'results' && (
              <button onClick={goBack} aria-label="Back" className="text-muted hover:text-ink mr-1">
                <FiChevronLeft size={20} />
              </button>
            )}
            <FiCompass className="text-brand" /> Style Finder
          </h2>
          <button onClick={onClose} aria-label="Close" className="text-ink">
            <FiX size={20} />
          </button>
        </div>

        {currentStep !== 'results' && (
          <div className="flex gap-1.5 px-6 pt-4">
            {stepsForProgress.map((_, i) => (
              <div
                key={i}
                className={`h-1.5 flex-1 rounded-full ${i <= progressIndex ? 'bg-brand' : 'bg-gray-200'}`}
              />
            ))}
          </div>
        )}

        <div className="p-6">
          {currentStep === 'category' && (
            <div>
              <p className="text-sm text-muted mb-4">What are you shopping for?</p>
              <div className="space-y-3">
                {categories.map((slug) => (
                  <QuizOption
                    key={slug}
                    label={CATEGORY_LABELS[slug] || slug}
                    onClick={() => chooseCategory(slug)}
                  />
                ))}
                <QuizOption label="Surprise Me" detail="Show everything" onClick={() => chooseCategory('')} />
              </div>
            </div>
          )}

          {currentStep === 'recipient' && (
            <div>
              <p className="text-sm text-muted mb-4">Who's it for?</p>
              <div className="space-y-3">
                <QuizOption label="A Kid" onClick={() => chooseRecipient('kids')} />
                <QuizOption label="Myself / An Adult" onClick={() => chooseRecipient('')} />
              </div>
            </div>
          )}

          {currentStep === 'vibe' && (
            <div>
              <p className="text-sm text-muted mb-4">Pick your vibe</p>
              <div className="space-y-3">
                {VIBE_OPTIONS.map((opt) => (
                  <QuizOption key={opt.key} label={opt.label} detail={opt.detail} onClick={() => chooseVibe(opt.key)} />
                ))}
              </div>
            </div>
          )}

          {currentStep === 'budget' && (
            <div>
              <p className="text-sm text-muted mb-4">What's your budget?</p>
              <div className="space-y-3">
                {BUDGET_OPTIONS.map((opt) => (
                  <QuizOption key={opt.key} label={opt.label} onClick={() => chooseBudget(opt.key)} />
                ))}
              </div>
            </div>
          )}

          {currentStep === 'results' && (
            <div>
              {loadingResults ? (
                <ProductGridSkeleton count={6} className="md:grid-cols-3" />
              ) : (
                <>
                  {!exact && (
                    <p className="text-sm text-muted mb-4">
                      No exact matches for that vibe in stock right now - here are great picks that fit the rest of
                      what you chose.
                    </p>
                  )}
                  {results && results.length > 0 ? (
                    <div className="grid grid-cols-2 md:grid-cols-3 gap-x-4 gap-y-8 items-start">
                      {results.map((product) => (
                        <ProductCard key={product.id} product={product} />
                      ))}
                    </div>
                  ) : (
                    <p className="text-sm text-muted text-center py-8">
                      Nothing in stock matches that combination right now. Try a different budget or browse
                      everything.
                    </p>
                  )}
                  <div className="flex items-center justify-between mt-6 pt-4 border-t border-gray-100">
                    <button onClick={restart} className="text-brand text-sm font-semibold uppercase hover:underline">
                      Start Over
                    </button>
                    <Link
                      to={`/products${category ? `?category=${category}` : ''}`}
                      onClick={onClose}
                      className="text-sm font-semibold uppercase text-ink hover:text-brand"
                    >
                      Browse All &rarr;
                    </Link>
                  </div>
                </>
              )}
            </div>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
};

export default StyleFinderModal;

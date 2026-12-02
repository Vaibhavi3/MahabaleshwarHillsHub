import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { FiEdit2, FiTrash2, FiStar } from 'react-icons/fi';
import api, { getImageUrl, getReviewPhotoUrl } from '../api/axiosConfig';
import { PhotoLightbox } from '../components/ReviewsSection';

const StarPicker = ({ value, onChange }) => (
  <div className="flex gap-1">
    {[1, 2, 3, 4, 5].map((n) => (
      <button
        key={n}
        type="button"
        onClick={() => onChange(n)}
        aria-label={`${n} star${n > 1 ? 's' : ''}`}
        className="text-2xl leading-none"
      >
        <FiStar className={n <= value ? 'text-brand fill-current' : 'text-gray-300'} />
      </button>
    ))}
  </div>
);

const FIT_OPTIONS = [
  { value: 'runs_small', label: 'Runs Small' },
  { value: 'true_to_size', label: 'True to Size' },
  { value: 'runs_large', label: 'Runs Large' },
];

const EditReviewForm = ({ review, onCancel, onSaved }) => {
  const [rating, setRating] = useState(review.rating);
  const [title, setTitle] = useState(review.title || '');
  const [comment, setComment] = useState(review.comment || '');
  const [fit, setFit] = useState(review.fit || null);
  const [saving, setSaving] = useState(false);

  const handleSave = async (e) => {
    e.preventDefault();
    if (rating < 1) {
      toast.error('Please pick a star rating');
      return;
    }
    setSaving(true);
    try {
      const { data } = await api.updateReview(review.id, {
        rating,
        title: title.trim() || null,
        comment: comment.trim() || null,
        fit: fit || null,
      });
      onSaved({ ...review, ...data });
      toast.success('Review updated');
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Could not update your review');
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSave} className="mt-3 pt-3 border-t border-gray-200">
      <div className="mb-3">
        <StarPicker value={rating} onChange={setRating} />
      </div>
      <input
        type="text"
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        placeholder="Review title (optional)"
        maxLength={100}
        className="border border-gray-300 rounded px-3 py-2 text-sm w-full mb-3"
      />
      <textarea
        value={comment}
        onChange={(e) => setComment(e.target.value)}
        placeholder="Share your experience (optional)"
        rows={3}
        className="border border-gray-300 rounded px-3 py-2 text-sm w-full mb-3"
      />
      <p className="text-xs font-semibold text-muted mb-1.5">How did it fit? (optional)</p>
      <div className="flex gap-2 mb-4">
        {FIT_OPTIONS.map((opt) => (
          <button
            key={opt.value}
            type="button"
            onClick={() => setFit(fit === opt.value ? null : opt.value)}
            className={`text-xs font-semibold px-3 py-1.5 rounded-full border transition-colors ${
              fit === opt.value ? 'bg-brand text-white border-brand' : 'bg-white text-ink border-gray-300 hover:border-brand'
            }`}
          >
            {opt.label}
          </button>
        ))}
      </div>
      <div className="flex gap-3">
        <button type="submit" disabled={saving} className="btn-primary px-5 py-2 text-sm disabled:opacity-60">
          {saving ? 'Saving…' : 'Save Changes'}
        </button>
        <button type="button" onClick={onCancel} className="btn-secondary px-5 py-2 text-sm">
          Cancel
        </button>
      </div>
    </form>
  );
};

const MyReviews = () => {
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editingId, setEditingId] = useState(null);
  const [deletingId, setDeletingId] = useState(null);
  const [lightbox, setLightbox] = useState(null); // { photoIds, index }

  useEffect(() => {
    api
      .getMyReviews()
      .then((response) => setReviews(response.data))
      .catch(() => toast.error('Could not load your reviews'))
      .finally(() => setLoading(false));
  }, []);

  const handleDelete = async (reviewId) => {
    if (!window.confirm('Delete this review? This cannot be undone.')) return;
    setDeletingId(reviewId);
    try {
      await api.deleteReview(reviewId);
      setReviews((prev) => prev.filter((r) => r.id !== reviewId));
      toast.success('Review deleted');
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Could not delete your review');
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="container mx-auto px-4 py-8 max-w-3xl">
      <h1 className="text-2xl font-extrabold text-ink mb-1">My Reviews</h1>
      <p className="text-sm text-muted mb-6">Everything you've rated and reviewed, in one place.</p>

      {loading ? (
        <div className="space-y-4">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-28 rounded border border-gray-200 bg-surface animate-pulse" />
          ))}
        </div>
      ) : reviews.length === 0 ? (
        <div className="text-center py-16">
          <p className="font-bold text-ink mb-1">You haven't written any reviews yet</p>
          <p className="text-sm text-muted mb-5">Reviews you leave on products you've bought will show up here.</p>
          <Link to="/orders" className="btn-primary">
            View Your Orders
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          {reviews.map((review) => (
            <div key={review.id} className="border border-gray-200 rounded p-4">
              <div className="flex gap-3">
                <Link to={`/products/${review.product_id}`} className="shrink-0 w-16 h-16 rounded overflow-hidden border border-gray-200 bg-surface">
                  {review.product_image && (
                    <img
                      src={getImageUrl(review.product_image)}
                      alt={review.product_name}
                      className="w-full h-full object-cover"
                    />
                  )}
                </Link>
                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <Link to={`/products/${review.product_id}`} className="text-sm font-bold text-ink hover:text-brand">
                        {review.product_name}
                      </Link>
                      <div className="flex items-center gap-2 mt-1">
                        <span className="flex items-center gap-1 bg-emerald-700 text-white text-xs font-bold px-2 py-0.5 rounded">
                          {review.rating} ★
                        </span>
                        {review.verified_purchase && (
                          <span className="text-xs font-semibold text-emerald-700">Verified Purchase</span>
                        )}
                      </div>
                    </div>
                    <div className="flex gap-2 shrink-0">
                      <button
                        onClick={() => setEditingId(editingId === review.id ? null : review.id)}
                        aria-label="Edit review"
                        className="text-muted hover:text-brand p-1"
                      >
                        <FiEdit2 size={16} />
                      </button>
                      <button
                        onClick={() => handleDelete(review.id)}
                        disabled={deletingId === review.id}
                        aria-label="Delete review"
                        className="text-muted hover:text-red-600 p-1 disabled:opacity-50"
                      >
                        <FiTrash2 size={16} />
                      </button>
                    </div>
                  </div>

                  {review.title && <p className="text-sm font-semibold text-ink mt-2">{review.title}</p>}
                  {review.comment && <p className="text-sm text-gray-700 mt-1">{review.comment}</p>}
                  {review.fit && (
                    <span className="inline-block text-xs font-semibold text-muted bg-surface px-2 py-0.5 rounded mt-2">
                      {FIT_OPTIONS.find((o) => o.value === review.fit)?.label}
                    </span>
                  )}

                  {(review.photo_ids || []).length > 0 && (
                    <div className="flex gap-2 mt-3">
                      {review.photo_ids.map((photoId, i) => (
                        <button
                          key={photoId}
                          type="button"
                          onClick={() => setLightbox({ photoIds: review.photo_ids, index: i })}
                          className="w-14 h-14 rounded overflow-hidden border border-gray-200"
                        >
                          <img src={getReviewPhotoUrl(photoId)} alt="Your upload" className="w-full h-full object-cover" />
                        </button>
                      ))}
                    </div>
                  )}

                  {editingId === review.id && (
                    <EditReviewForm
                      review={review}
                      onCancel={() => setEditingId(null)}
                      onSaved={(updated) => {
                        setReviews((prev) => prev.map((r) => (r.id === updated.id ? { ...r, ...updated } : r)));
                        setEditingId(null);
                      }}
                    />
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {lightbox && (
        <PhotoLightbox photoIds={lightbox.photoIds} startIndex={lightbox.index} onClose={() => setLightbox(null)} />
      )}
    </div>
  );
};

export default MyReviews;

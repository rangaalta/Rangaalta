import { useEffect, useState } from 'react';
import { CheckCircle2, ExternalLink, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  formatReviewDate,
  REVIEW_SOURCE_LABELS,
  submitCustomerReview,
} from '../firebase/reviews';
import { formatAdminError } from '../firebase/products';
import { FIELD_LIMITS, Product, Review } from '../types';
import { StarDisplay, StarPicker } from './StarRating';

interface ProductReviewsSectionProps {
  product: Product;
  approvedReviews: Review[];
  ownReviews: Review[];
  loading: boolean;
  onOpenSignIn: () => void;
  onSubmitted: (review: Review) => void;
}

export function ProductReviewsSection({
  product,
  approvedReviews,
  ownReviews,
  loading,
  onOpenSignIn,
  onSubmitted,
}: ProductReviewsSectionProps) {
  const { user, authReady } = useAuth();
  const [formOpen, setFormOpen] = useState(false);
  const [rating, setRating] = useState(5);
  const [authorName, setAuthorName] = useState('');
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submittedNote, setSubmittedNote] = useState(false);
  const [lightboxUrl, setLightboxUrl] = useState<{ url: string; alt: string } | null>(null);
  const [failedPhotos, setFailedPhotos] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (user?.displayName && !authorName) {
      setAuthorName(user.displayName.slice(0, FIELD_LIMITS.reviewAuthor));
    }
  }, [user?.displayName, authorName]);

  useEffect(() => {
    setFormOpen(false);
    setSubmittedNote(false);
    setError(null);
    setTitle('');
    setBody('');
    setRating(5);
  }, [product.id]);

  useEffect(() => {
    if (!lightboxUrl) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightboxUrl(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [lightboxUrl]);

  const count = approvedReviews.length;
  const average =
    count > 0
      ? Math.round((approvedReviews.reduce((acc, r) => acc + r.rating, 0) / count) * 10) / 10
      : 0;

  const pendingOrHiddenOwn = ownReviews.filter((r) => r.status !== 'approved');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const created = await submitCustomerReview({
        productId: product.id,
        productName: product.name,
        authorName,
        rating,
        title,
        body,
      });
      setSubmittedNote(true);
      setFormOpen(false);
      setTitle('');
      setBody('');
      setRating(5);
      onSubmitted(created);
    } catch (err) {
      setError(formatAdminError(err, 'Could not submit your review right now.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section
      id="customer-reviews"
      className="mt-20 pt-14 border-t border-[#E6DDD0] space-y-10"
    >
      {/* Header row */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-6">
        <div className="space-y-2">
          <p className="text-xs text-[#8F1D21] font-medium">Customer Reviews</p>
          <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[#1F1916]">
            {count > 0 ? 'Words from Brides & Families' : 'Share Your Experience'}
          </h2>
          {count > 0 && (
            <div className="flex items-center gap-2.5 text-sm text-[#66594F] pt-0.5">
              <StarDisplay rating={average} size="md" label={`${average} out of 5 stars`} />
              <span className="font-semibold text-[#1F1916] tabular-nums">{average.toFixed(1)}</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">
                {count} {count === 1 ? 'review' : 'reviews'}
              </span>
            </div>
          )}
        </div>

        <div className="shrink-0">
          {!authReady ? null : !user ? (
            <button
              type="button"
              onClick={onOpenSignIn}
              className="px-5 py-2.5 text-xs font-medium border border-[#1F1916] text-[#1F1916] hover:bg-[#1F1916] hover:text-white transition-colors rounded-sm cursor-pointer"
            >
              Sign In to Write a Review
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                setSubmittedNote(false);
                setError(null);
                setFormOpen((v) => !v);
              }}
              className="px-5 py-2.5 text-xs font-medium bg-[#1F1916] text-white hover:bg-[#8F1D21] transition-colors rounded-sm cursor-pointer"
            >
              {formOpen ? 'Cancel' : 'Write a Review'}
            </button>
          )}
        </div>
      </div>

      {/* Confirmation notice after submission */}
      {submittedNote && (
        <div className="bg-[#2D6A4F]/5 border border-[#2D6A4F]/25 p-4 flex items-start gap-2.5 text-xs text-[#2D6A4F]">
          <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
          <p className="leading-relaxed">
            Thank you for sharing your review! It has been sent to our Nabadwip studio and will
            appear publicly once approved.
          </p>
        </div>
      )}

      {/* Inline review form for signed-in customers */}
      {user && formOpen && (
        <form
          onSubmit={handleSubmit}
          className="bg-white border border-[#E6DDD0] p-6 sm:p-8 space-y-5 max-w-2xl"
        >
          <div className="space-y-1">
            <h3 className="font-display text-2xl font-semibold text-[#1F1916]">
              Review {product.name}
            </h3>
            <p className="text-xs text-[#66594F]">
              All reviews are briefly checked by our studio team before appearing on this page.
            </p>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="review-rating" className="block text-xs font-semibold text-[#1F1916]">
              Your Rating *
            </label>
            <StarPicker id="review-rating" value={rating} onChange={setRating} />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="review-author"
                className="block text-xs font-semibold text-[#1F1916] mb-1"
              >
                Your Name *
              </label>
              <input
                id="review-author"
                type="text"
                required
                minLength={2}
                maxLength={FIELD_LIMITS.reviewAuthor}
                value={authorName}
                onChange={(e) => setAuthorName(e.target.value)}
                placeholder="e.g. Debjani Mukherjee"
                className="w-full px-3.5 py-2.5 text-sm border border-[#E6DDD0] bg-[#FAF7F2] rounded-sm focus:border-[#8F1D21]"
              />
            </div>

            <div>
              <label
                htmlFor="review-title"
                className="block text-xs font-semibold text-[#1F1916] mb-1"
              >
                Headline (optional)
              </label>
              <input
                id="review-title"
                type="text"
                maxLength={FIELD_LIMITS.reviewTitle}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Looked gorgeous at our Gaye Holud"
                className="w-full px-3.5 py-2.5 text-sm border border-[#E6DDD0] bg-[#FAF7F2] rounded-sm focus:border-[#8F1D21]"
              />
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label htmlFor="review-body" className="block text-xs font-semibold text-[#1F1916]">
                Your Review *
              </label>
              <span className="text-[11px] text-[#66594F] tabular-nums">
                {body.length}/{FIELD_LIMITS.reviewBody}
              </span>
            </div>
            <textarea
              id="review-body"
              rows={4}
              required
              minLength={10}
              maxLength={FIELD_LIMITS.reviewBody}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="Share details about the paintwork, finish, packaging, or how it looked on your wedding day…"
              className="w-full px-3.5 py-2.5 text-sm border border-[#E6DDD0] bg-[#FAF7F2] rounded-sm focus:border-[#8F1D21]"
            />
          </div>

          {error && (
            <p className="text-xs text-[#8F1D21] bg-[#8F1D21]/5 border border-[#8F1D21]/25 p-3">
              {error}
            </p>
          )}

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="submit"
              disabled={submitting}
              className="px-6 py-2.5 text-xs font-medium bg-[#8F1D21] text-white hover:bg-[#6E1216] disabled:opacity-60 rounded-sm cursor-pointer"
            >
              {submitting ? 'Submitting…' : 'Submit Review'}
            </button>
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="px-4 py-2.5 text-xs font-medium text-[#66594F] hover:text-[#1F1916] cursor-pointer"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {/* Signed-in customer's own pending/hidden reviews for this product */}
      {pendingOrHiddenOwn.length > 0 && (
        <div className="space-y-4">
          {pendingOrHiddenOwn.map((review) => {
            const dateText = formatReviewDate(review);
            return (
              <article
                key={review.id}
                className="bg-[#F4EFE6] border border-[#E6DDD0] p-5 space-y-2.5 max-w-2xl"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <StarDisplay rating={review.rating} />
                  <span className="text-[11px] italic text-[#66594F]">
                    {review.status === 'pending'
                      ? 'Your review — awaiting studio approval'
                      : 'Hidden from public display'}
                  </span>
                </div>
                {review.title && (
                  <h3 className="font-display text-lg font-semibold text-[#1F1916]">
                    {review.title}
                  </h3>
                )}
                <p className="text-sm text-[#3F352E] leading-relaxed whitespace-pre-line">
                  {review.body}
                </p>
                <p className="text-xs text-[#66594F]">
                  {review.authorName}
                  {dateText ? (
                    <>
                      <span className="mx-1.5" aria-hidden="true">
                        ·
                      </span>
                      <span>{dateText}</span>
                    </>
                  ) : null}
                </p>
              </article>
            );
          })}
        </div>
      )}

      {/* Approved reviews list */}
      {loading ? (
        <p className="text-sm text-[#66594F]">Loading customer reviews…</p>
      ) : approvedReviews.length === 0 ? (
        <div className="bg-white border border-[#E6DDD0] p-8 sm:p-10 text-center space-y-3">
          <p className="font-display text-2xl font-semibold text-[#1F1916]">
            No reviews for this piece yet
          </p>
          <p className="text-sm text-[#66594F] max-w-md mx-auto leading-relaxed">
            Ordered {product.name} for your ceremony or gifting? Be the first to share a note for
            future brides and families.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {approvedReviews.map((review) => {
            const dateText = formatReviewDate(review);
            const showPhoto = Boolean(review.photoUrl && !failedPhotos[review.id]);

            return (
              <article
                key={review.id}
                className="bg-white border border-[#E6DDD0] p-6 flex flex-col justify-between gap-4"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-3">
                    <StarDisplay rating={review.rating} />
                    {review.sourceUrl ? (
                      <a
                        href={review.sourceUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-[11px] font-medium text-[#8F1D21] hover:underline underline-offset-4 shrink-0"
                      >
                        <span>View post</span>
                        <ExternalLink className="w-3 h-3" aria-hidden="true" />
                      </a>
                    ) : null}
                  </div>

                  {review.title && (
                    <h3 className="font-display text-xl font-semibold text-[#1F1916] leading-snug">
                      {review.title}
                    </h3>
                  )}

                  <p className="text-sm text-[#3F352E] leading-relaxed whitespace-pre-line">
                    {review.body}
                  </p>

                  {showPhoto && (
                    <button
                      type="button"
                      onClick={() =>
                        setLightboxUrl({
                          url: review.photoUrl!,
                          alt: `Review photo shared by ${review.authorName}`,
                        })
                      }
                      className="block w-28 h-28 overflow-hidden border border-[#E6DDD0] bg-[#F4EFE6] hover:border-[#8F1D21] transition-colors cursor-pointer"
                      aria-label={`Enlarge photo from ${review.authorName}'s review`}
                    >
                      <img
                        src={review.photoUrl}
                        alt={`Shared by ${review.authorName}`}
                        referrerPolicy="no-referrer"
                        onError={() =>
                          setFailedPhotos((prev) => ({ ...prev, [review.id]: true }))
                        }
                        className="w-full h-full object-cover"
                      />
                    </button>
                  )}
                </div>

                {/* Unboxed quiet inline metadata with · separators */}
                <p className="pt-3 border-t border-[#E6DDD0]/80 text-xs text-[#66594F] flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                  <span className="font-medium text-[#1F1916]">{review.authorName}</span>
                  <span aria-hidden="true">·</span>
                  <span>{REVIEW_SOURCE_LABELS[review.source]}</span>
                  {dateText ? (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>{dateText}</span>
                    </>
                  ) : null}
                </p>
              </article>
            );
          })}
        </div>
      )}

      {/* Photo lightbox modal */}
      {lightboxUrl && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Review photo preview"
          onClick={() => setLightboxUrl(null)}
          className="fixed inset-0 z-50 bg-[#1F1916]/85 flex items-center justify-center p-4 sm:p-8"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative max-w-2xl w-full bg-[#FAF7F2] border border-[#E6DDD0] p-2"
          >
            <button
              type="button"
              onClick={() => setLightboxUrl(null)}
              aria-label="Close photo preview"
              className="absolute -top-10 right-0 inline-flex items-center gap-1 text-xs font-medium text-white hover:text-[#E6DDD0] cursor-pointer"
            >
              <X className="w-4 h-4" />
              <span>Close</span>
            </button>
            <img
              src={lightboxUrl.url}
              alt={lightboxUrl.alt}
              referrerPolicy="no-referrer"
              className="w-full max-h-[80vh] object-contain bg-[#F4EFE6]"
            />
          </div>
        </div>
      )}
    </section>
  );
}

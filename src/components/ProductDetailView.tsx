import { useEffect, useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  Check,
  ExternalLink,
  Heart,
  Minus,
  Plus,
  ShoppingBag,
  Star,
  Zap
} from 'lucide-react';
import {
  fetchProductDetail,
  submitProductReview
} from '../lib/api';
import { apiUrl } from '../lib/api-url';
import {
  formatInrFromPaise,
  type CatalogProduct,
  type ProductReviewSummary
} from '../types';

interface ProductDetailViewProps {
  productId: string;
  initialProduct?: CatalogProduct | null;
  wishlist: string[];
  isSignedIn: boolean;
  defaultDisplayName?: string;
  onBack: () => void;
  onToggleWishlist: (productId: string) => void;
  onAddToBag: (productId: string, quantity: number) => void;
  onBuyNow: (productId: string, quantity: number) => void;
  onReviewsUpdated: (productId: string, summary: ProductReviewSummary) => void;
}

export function ProductDetailView({
  productId,
  initialProduct,
  wishlist,
  isSignedIn,
  defaultDisplayName,
  onBack,
  onToggleWishlist,
  onAddToBag,
  onBuyNow,
  onReviewsUpdated
}: ProductDetailViewProps) {
  const [product, setProduct] = useState<CatalogProduct | null>(initialProduct || null);
  const [reviewSummary, setReviewSummary] = useState<ProductReviewSummary | null>(null);
  const [loading, setLoading] = useState(!initialProduct);
  const [error, setError] = useState('');
  const [selectedImageIdx, setSelectedImageIdx] = useState(0);
  const [quantity, setQuantity] = useState(1);
  const [addedFeedback, setAddedFeedback] = useState(false);

  // Review editor state
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [reviewName, setReviewName] = useState(defaultDisplayName || '');
  const [submittingReview, setSubmittingReview] = useState(false);
  const [reviewStatus, setReviewStatus] = useState('');
  const [reviewError, setReviewError] = useState('');

  useEffect(() => {
    let active = true;
    setSelectedImageIdx(0);
    setQuantity(1);
    setAddedFeedback(false);
    setReviewStatus('');
    setReviewError('');

    (async () => {
      try {
        if (!initialProduct) setLoading(true);
        const res = await fetchProductDetail(productId);
        if (!active) return;
        setProduct(res.product);
        setReviewSummary(res.reviews);
        if (res.reviews.existingReview) {
          setReviewRating(res.reviews.existingReview.rating);
          setReviewComment(res.reviews.existingReview.comment);
          setReviewName(res.reviews.existingReview.displayName);
        } else if (defaultDisplayName) {
          setReviewName(defaultDisplayName);
        }
        setError('');
      } catch (err) {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Unable to load product.');
      } finally {
        if (active) setLoading(false);
      }
    })();

    return () => {
      active = false;
    };
  }, [productId, initialProduct, isSignedIn, defaultDisplayName]);

  if (loading && !product) {
    return (
      <div className="space-y-4 py-6">
        <button
          type="button"
          onClick={onBack}
          className="min-h-[44px] inline-flex items-center gap-2 text-sm font-medium text-[#5D4F6E] dark:text-[#B6A8CA]"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to storefront</span>
        </button>
        <div className="rounded-2xl border border-[#EAE3F3] dark:border-[#2F2442] bg-[#FFFFFF] dark:bg-[#1C1428] p-10 text-center text-sm text-[#5D4F6E] dark:text-[#B6A8CA]">
          Loading product details...
        </div>
      </div>
    );
  }

  if (error || !product) {
    return (
      <div className="space-y-4 py-6">
        <button
          type="button"
          onClick={onBack}
          className="min-h-[44px] inline-flex items-center gap-2 text-sm font-medium text-[#5D4F6E] dark:text-[#B6A8CA]"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to storefront</span>
        </button>
        <div className="rounded-2xl border border-[#EAE3F3] dark:border-[#2F2442] bg-[#FFFFFF] dark:bg-[#1C1428] p-8 text-center space-y-3">
          <p className="text-base font-semibold text-[#191124] dark:text-[#F5EFFB]">
            {error || 'Product not found'}
          </p>
          <button
            type="button"
            onClick={onBack}
            className="min-h-[44px] px-5 rounded-xl bg-[#6B3FA0] dark:bg-[#A77BE8] text-white dark:text-[#120D1A] text-sm font-semibold"
          >
            Return to catalog
          </button>
        </div>
      </div>
    );
  }

  const galleryImages = [
    product.cachedImagePath,
    ...product.additionalImages.map((img) => img.backendPath)
  ].filter(Boolean);
  const activeImage = galleryImages[selectedImageIdx] || product.cachedImagePath;
  const wished = wishlist.includes(product.id);

  async function handleReviewSubmit(e: FormEvent) {
    e.preventDefault();
    if (!product) return;
    setReviewError('');
    setReviewStatus('');
    setSubmittingReview(true);
    try {
      const res = await submitProductReview({
        productId: product.id,
        displayName: reviewName,
        rating: reviewRating,
        comment: reviewComment
      });
      setReviewSummary({
        ...res.summary,
        eligibleToReview: true,
        existingReview: res.summary.reviews[0] || null
      });
      onReviewsUpdated(product.id, res.summary);
      setReviewStatus('Review saved.');
    } catch (err) {
      setReviewError(err instanceof Error ? err.message : 'Unable to save review.');
    } finally {
      setSubmittingReview(false);
    }
  }

  return (
    <div className="space-y-6 pb-8">
      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="min-h-[44px] px-3 -ml-3 rounded-xl inline-flex items-center gap-2 text-sm font-medium text-[#5D4F6E] dark:text-[#B6A8CA] hover:bg-[#F2ECF9] dark:hover:bg-[#261D36] hover:text-[#191124] dark:hover:text-[#F5EFFB] transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back</span>
        </button>

        <span className="text-xs font-medium text-[#6B3FA0] dark:text-[#A77BE8]">
          {product.category}
        </span>
      </div>

      {/* Contiguous Purchase Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Gallery */}
        <div className="lg:col-span-7 space-y-3">
          <div className="aspect-[4/3] rounded-2xl bg-[#FFFFFF] dark:bg-[#221931] border border-[#EAE3F3] dark:border-[#2F2442] p-4 flex items-center justify-center overflow-hidden">
            <img
              src={apiUrl(activeImage)}
              alt={product.name}
              className="w-full h-full object-contain rounded-xl"
            />
          </div>

          {galleryImages.length > 1 && (
            <div className="flex gap-2.5 overflow-x-auto pb-1">
              {galleryImages.map((src, idx) => (
                <button
                  key={src}
                  type="button"
                  onClick={() => setSelectedImageIdx(idx)}
                  aria-label={`View photo ${idx + 1}`}
                  className={`w-20 h-16 rounded-xl border p-1 bg-[#FFFFFF] dark:bg-[#221931] shrink-0 overflow-hidden cursor-pointer ${
                    idx === selectedImageIdx
                      ? 'border-[#6B3FA0] dark:border-[#A77BE8] ring-2 ring-[#6B3FA0]/25 dark:ring-[#A77BE8]/25'
                      : 'border-[#EAE3F3] dark:border-[#2F2442]'
                  }`}
                >
                  <img src={apiUrl(src)} alt="" className="w-full h-full object-contain" />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Right Purchase & Specs Module */}
        <div className="lg:col-span-5 space-y-5">
          <div className="rounded-2xl border border-[#EAE3F3] dark:border-[#2F2442] bg-[#FFFFFF] dark:bg-[#1C1428] p-5 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-1">
                <p className="text-xs font-semibold uppercase tracking-[0.08em] text-[#6B3FA0] dark:text-[#A77BE8]">
                  {product.brand}
                </p>
                <h1 className="text-xl md:text-2xl font-bold text-[#191124] dark:text-[#F5EFFB] leading-snug">
                  {product.name}
                </h1>
                <p className="text-sm text-[#5D4F6E] dark:text-[#B6A8CA]">{product.variant}</p>
              </div>

              <button
                type="button"
                onClick={() => onToggleWishlist(product.id)}
                aria-label={wished ? 'Remove from wishlist' : 'Save to wishlist'}
                aria-pressed={wished}
                className={`min-h-[48px] min-w-[48px] shrink-0 rounded-xl border flex items-center justify-center transition-colors cursor-pointer ${
                  wished
                    ? 'bg-[#F2ECF9] dark:bg-[#32234B] border-[#6B3FA0]/40 dark:border-[#A77BE8]/50 text-[#6B3FA0] dark:text-[#A77BE8]'
                    : 'bg-[#FAF8FC] dark:bg-[#261D36] border-[#EAE3F3] dark:border-[#2F2442] text-[#5D4F6E] dark:text-[#B6A8CA]'
                }`}
              >
                <Heart className={`w-5 h-5 ${wished ? 'fill-current' : ''}`} />
              </button>
            </div>

            <div className="pt-1 space-y-1">
              <div className="flex items-baseline gap-3">
                <span className="text-2xl font-bold tabular-nums text-[#191124] dark:text-[#F5EFFB]">
                  {formatInrFromPaise(product.pricePaise)}
                </span>
                <span
                  className={`text-xs font-semibold ${
                    product.available
                      ? 'text-emerald-700 dark:text-emerald-400'
                      : 'text-red-600 dark:text-red-400'
                  }`}
                >
                  {product.available
                    ? product.stock <= 5
                      ? `Only ${product.stock} left in stock`
                      : 'In stock'
                    : 'Currently out of stock'}
                </span>
              </div>
              <p className="text-xs text-[#5D4F6E] dark:text-[#B6A8CA]">
                {product.provenance.priceSource} · Free delivery from ₹999 (₹40 below ₹999)
              </p>
            </div>

            {/* Quantity & CTAs */}
            <div className="space-y-3 pt-1">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-[#191124] dark:text-[#F5EFFB]">
                  Quantity
                </span>
                <div className="inline-flex items-center rounded-xl border border-[#EAE3F3] dark:border-[#2F2442] bg-[#FAF8FC] dark:bg-[#150F20]">
                  <button
                    type="button"
                    onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                    disabled={quantity <= 1}
                    aria-label="Decrease quantity"
                    className="min-h-[44px] min-w-[44px] flex items-center justify-center text-[#191124] dark:text-[#F5EFFB] disabled:opacity-40 cursor-pointer"
                  >
                    <Minus className="w-4 h-4" />
                  </button>
                  <span className="px-3.5 text-sm font-semibold tabular-nums text-[#191124] dark:text-[#F5EFFB]">
                    {quantity}
                  </span>
                  <button
                    type="button"
                    onClick={() => setQuantity((q) => Math.min(product.stock || 1, q + 1))}
                    disabled={!product.available || quantity >= product.stock}
                    aria-label="Increase quantity"
                    className="min-h-[44px] min-w-[44px] flex items-center justify-center text-[#191124] dark:text-[#F5EFFB] disabled:opacity-40 cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <button
                  type="button"
                  disabled={!product.available}
                  onClick={() => {
                    onAddToBag(product.id, quantity);
                    setAddedFeedback(true);
                    setTimeout(() => setAddedFeedback(false), 1800);
                  }}
                  className="min-h-[48px] px-4 rounded-xl bg-[#F2ECF9] hover:bg-[#E5DAF3] dark:bg-[#2A1F3E] dark:hover:bg-[#372952] text-[#4C2978] dark:text-[#F5EFFB] font-semibold text-sm inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-40 cursor-pointer"
                >
                  {addedFeedback ? (
                    <>
                      <Check className="w-4 h-4" />
                      <span>Added to bag</span>
                    </>
                  ) : (
                    <>
                      <ShoppingBag className="w-4 h-4" />
                      <span>Add to bag</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  disabled={!product.available}
                  onClick={() => onBuyNow(product.id, quantity)}
                  className="min-h-[48px] px-4 rounded-xl bg-[#6B3FA0] hover:bg-[#59308A] dark:bg-[#A77BE8] dark:hover:bg-[#9362DC] text-white dark:text-[#120D1A] font-semibold text-sm inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-40 cursor-pointer"
                >
                  <Zap className="w-4 h-4" />
                  <span>Buy now</span>
                </button>
              </div>
            </div>
          </div>

          {/* Description & Category Specs */}
          <div className="rounded-2xl border border-[#EAE3F3] dark:border-[#2F2442] bg-[#FFFFFF] dark:bg-[#1C1428] p-5 space-y-4">
            <div className="space-y-1.5">
              <h2 className="text-sm font-semibold text-[#191124] dark:text-[#F5EFFB]">
                Product overview
              </h2>
              <p className="text-sm text-[#5D4F6E] dark:text-[#B6A8CA] leading-relaxed">
                {product.description}
              </p>
            </div>

            {product.specs.length > 0 && (
              <div className="pt-2 border-t border-[#EAE3F3] dark:border-[#2F2442] space-y-2">
                <h3 className="text-xs font-semibold uppercase tracking-[0.06em] text-[#5D4F6E] dark:text-[#B6A8CA]">
                  Specifications
                </h3>
                <dl className="divide-y divide-[#EAE3F3] dark:divide-[#2F2442]">
                  {product.specs.map((spec) => (
                    <div
                      key={spec.label}
                      className="py-2 flex items-baseline justify-between gap-4 text-sm"
                    >
                      <dt className="text-[#5D4F6E] dark:text-[#B6A8CA]">{spec.label}</dt>
                      <dd className="font-medium text-right text-[#191124] dark:text-[#F5EFFB]">
                        {spec.value}
                      </dd>
                    </div>
                  ))}
                </dl>
              </div>
            )}

            {/* Discreet Wikimedia Commons image attribution */}
            {product.provenance.attributionText && (
              <div className="pt-3 border-t border-[#EAE3F3] dark:border-[#2F2442] text-xs text-[#7B6D8D] dark:text-[#9889AE] flex flex-wrap items-center justify-between gap-2">
                <span>{product.provenance.attributionText}</span>
                {product.provenance.imageSource && (
                  <a
                    href={product.provenance.imageSource}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-[#6B3FA0] dark:text-[#A77BE8] hover:underline"
                  >
                    <span>Source</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Customer Reviews Section */}
      <section
        aria-label="Customer reviews"
        className="rounded-2xl border border-[#EAE3F3] dark:border-[#2F2442] bg-[#FFFFFF] dark:bg-[#1C1428] p-5 md:p-6 space-y-5"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-[#191124] dark:text-[#F5EFFB]">
              Customer reviews
            </h2>
            {reviewSummary && reviewSummary.reviewCount > 0 && reviewSummary.averageRating !== null ? (
              <div className="flex items-center gap-2 mt-1">
                <div className="inline-flex items-center gap-1 text-base font-bold tabular-nums text-[#191124] dark:text-[#F5EFFB]">
                  <Star className="w-4 h-4 fill-amber-400 text-amber-400" />
                  <span>{reviewSummary.averageRating.toFixed(1)}</span>
                </div>
                <span className="text-sm text-[#5D4F6E] dark:text-[#B6A8CA]">
                  based on {reviewSummary.reviewCount}{' '}
                  {reviewSummary.reviewCount === 1 ? 'review' : 'reviews'}
                </span>
              </div>
            ) : (
              <p className="text-sm text-[#5D4F6E] dark:text-[#B6A8CA] mt-1">
                No reviews yet
              </p>
            )}
          </div>
        </div>

        {/* Rating Breakdown Bars when reviews > 0 */}
        {reviewSummary && reviewSummary.reviewCount > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-1.5">
              {(['5', '4', '3', '2', '1'] as const).map((starKey) => {
                const count = reviewSummary.starDistribution[starKey] || 0;
                const pct =
                  reviewSummary.reviewCount > 0
                    ? Math.round((count / reviewSummary.reviewCount) * 100)
                    : 0;
                return (
                  <div key={starKey} className="flex items-center gap-2.5 text-xs">
                    <span className="w-8 tabular-nums text-[#5D4F6E] dark:text-[#B6A8CA]">
                      {starKey} star
                    </span>
                    <div className="flex-1 h-2 rounded-full bg-[#F2ECF9] dark:bg-[#261D36] overflow-hidden">
                      <div
                        className="h-full bg-[#6B3FA0] dark:bg-[#A77BE8] rounded-full"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <span className="w-7 text-right tabular-nums text-[#5D4F6E] dark:text-[#B6A8CA]">
                      {count}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Review Submission Form (only shown to eligible purchasers) */}
        {reviewSummary?.eligibleToReview && (
          <form
            onSubmit={handleReviewSubmit}
            className="rounded-2xl border border-[#EAE3F3] dark:border-[#2F2442] bg-[#FAF8FC] dark:bg-[#150F20] p-4 space-y-3"
          >
            <h3 className="text-sm font-semibold text-[#191124] dark:text-[#F5EFFB]">
              {reviewSummary.existingReview ? 'Edit your review' : 'Write a review'}
            </h3>

            <div className="flex items-center gap-1.5">
              {[1, 2, 3, 4, 5].map((value) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => setReviewRating(value)}
                  aria-label={`${value} stars`}
                  className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl hover:bg-[#F2ECF9] dark:hover:bg-[#261D36] cursor-pointer"
                >
                  <Star
                    className={`w-5 h-5 ${
                      value <= reviewRating
                        ? 'fill-amber-400 text-amber-400'
                        : 'text-[#C8BCD8] dark:text-[#4D3D68]'
                    }`}
                  />
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="block space-y-1">
                <span className="text-xs font-medium text-[#5D4F6E] dark:text-[#B6A8CA]">
                  Display name
                </span>
                <input
                  type="text"
                  value={reviewName}
                  onChange={(e) => setReviewName(e.target.value)}
                  placeholder="Your name"
                  maxLength={48}
                  className="w-full min-h-[44px] px-3.5 rounded-xl bg-white dark:bg-[#1C1428] border border-[#EAE3F3] dark:border-[#2F2442] text-sm text-[#191124] dark:text-[#F5EFFB]"
                />
              </label>
            </div>

            <label className="block space-y-1">
              <span className="text-xs font-medium text-[#5D4F6E] dark:text-[#B6A8CA]">
                Written feedback
              </span>
              <textarea
                rows={3}
                value={reviewComment}
                onChange={(e) => setReviewComment(e.target.value)}
                required
                minLength={3}
                maxLength={600}
                placeholder="Share build quality, sizing, or daily usability notes..."
                className="w-full p-3.5 rounded-xl bg-white dark:bg-[#1C1428] border border-[#EAE3F3] dark:border-[#2F2442] text-sm text-[#191124] dark:text-[#F5EFFB]"
              />
            </label>

            {reviewError && (
              <p className="text-xs text-red-600 dark:text-red-400">{reviewError}</p>
            )}
            {reviewStatus && (
              <p className="text-xs text-emerald-700 dark:text-emerald-400">{reviewStatus}</p>
            )}

            <button
              type="submit"
              disabled={submittingReview}
              className="min-h-[44px] px-5 rounded-xl bg-[#6B3FA0] hover:bg-[#59308A] dark:bg-[#A77BE8] dark:hover:bg-[#9362DC] text-white dark:text-[#120D1A] text-sm font-semibold disabled:opacity-50 cursor-pointer"
            >
              {submittingReview
                ? 'Saving...'
                : reviewSummary.existingReview
                  ? 'Update review'
                  : 'Submit review'}
            </button>
          </form>
        )}

        {/* Review List */}
        {reviewSummary && reviewSummary.reviews.length > 0 && (
          <div className="divide-y divide-[#EAE3F3] dark:divide-[#2F2442]">
            {reviewSummary.reviews.map((rev) => (
              <div key={rev.id} className="py-4 first:pt-0 last:pb-0 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold text-[#191124] dark:text-[#F5EFFB]">
                      {rev.displayName}
                    </span>
                    <span className="inline-flex items-center gap-0.5 text-xs font-medium text-[#191124] dark:text-[#F5EFFB]">
                      <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                      {rev.rating}
                    </span>
                  </div>
                  <span className="text-xs text-[#7B6D8D] dark:text-[#9889AE]">
                    {new Date(rev.updatedAt).toLocaleDateString('en-IN', {
                      day: 'numeric',
                      month: 'short',
                      year: 'numeric'
                    })}
                  </span>
                </div>
                <p className="text-sm text-[#5D4F6E] dark:text-[#B6A8CA] leading-relaxed">
                  {rev.comment}
                </p>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

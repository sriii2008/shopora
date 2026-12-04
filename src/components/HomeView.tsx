import {
  ArrowRight,
  Backpack,
  Dumbbell,
  Heart,
  Headphones,
  Lamp,
  LayoutGrid,
  Plus,
  Search,
  Shirt,
  Star,
  X
} from 'lucide-react';
import {
  DEPARTMENTS,
  formatInrFromPaise,
  type CatalogProduct,
  type ReviewAggregate,
  type ShoporaDepartment
} from '../types';
import { apiUrl } from '../lib/api-url';

interface HomeViewProps {
  products: CatalogProduct[];
  reviewAggregates: Record<string, ReviewAggregate>;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  selectedDepartment: ShoporaDepartment;
  onSelectDepartment: (dept: ShoporaDepartment) => void;
  wishlist: string[];
  onToggleWishlist: (productId: string) => void;
  onAddToBag: (productId: string) => void;
  onOpenProduct: (productId: string) => void;
  onClearFilters: () => void;
}

const DEPARTMENT_THUMBNAILS: Record<
  Exclude<ShoporaDepartment, 'All'>,
  { image: string; icon: typeof Headphones; shortLabel: string }
> = {
  Electronics: {
    image: '/catalog-images/sony-wh1000xm3_0.jpg',
    icon: Headphones,
    shortLabel: 'Electronics'
  },
  Fashion: {
    image: '/catalog-images/converse-chuck-taylor_0.jpg',
    icon: Shirt,
    shortLabel: 'Fashion'
  },
  'Bags & Accessories': {
    image: '/catalog-images/sandqvist-canvas-backpack_0.jpg',
    icon: Backpack,
    shortLabel: 'Bags & Watches'
  },
  'Home & Living': {
    image: '/catalog-images/anglepoise-1208-lamp_0.jpg',
    icon: Lamp,
    shortLabel: 'Home & Living'
  },
  'Sports & Fitness': {
    image: '/catalog-images/adidas-brazuca-football_0.jpg',
    icon: Dumbbell,
    shortLabel: 'Sports & Fitness'
  }
};

export function HomeView({
  products,
  reviewAggregates,
  searchQuery,
  onSearchChange,
  selectedDepartment,
  onSelectDepartment,
  wishlist,
  onToggleWishlist,
  onAddToBag,
  onOpenProduct,
  onClearFilters
}: HomeViewProps) {
  const normalizedQuery = searchQuery.trim().toLowerCase();
  const isSearching = normalizedQuery.length > 0;
  const showFeatureBanner = !isSearching && selectedDepartment === 'All';

  const filteredProducts = products.filter((product) => {
    if (selectedDepartment !== 'All' && product.category !== selectedDepartment) {
      return false;
    }
    if (!normalizedQuery) return true;
    return (
      product.name.toLowerCase().includes(normalizedQuery) ||
      product.brand.toLowerCase().includes(normalizedQuery) ||
      product.category.toLowerCase().includes(normalizedQuery) ||
      product.variant.toLowerCase().includes(normalizedQuery)
    );
  });

  return (
    <div className="space-y-5">
      {/* Search bar */}
      <div className="relative">
        <Search className="w-4 h-4 text-[#5D4F6E] dark:text-[#B6A8CA] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          type="search"
          value={searchQuery}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder="Search products, brands and categories"
          aria-label="Search products, brands and categories"
          className={`w-full min-h-[48px] pl-10 ${
            isSearching ? 'pr-11' : 'pr-4'
          } rounded-2xl bg-[#FFFFFF] dark:bg-[#1C1428] border border-[#EAE3F3] dark:border-[#2F2442] text-sm text-[#191124] dark:text-[#F5EFFB] placeholder:text-[#7B6D8D] dark:placeholder:text-[#8E7FA3] focus:outline-none focus:border-[#6B3FA0] dark:focus:border-[#A77BE8] shadow-xs`}
        />
        {isSearching && (
          <button
            type="button"
            onClick={() => onSearchChange('')}
            aria-label="Clear search"
            className="absolute right-1.5 top-1/2 -translate-y-1/2 min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-[#5D4F6E] dark:text-[#B6A8CA] hover:bg-[#F2ECF9] dark:hover:bg-[#261D36]"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Department Navigation */}
      <div
        className="flex items-center gap-2.5 overflow-x-auto no-scrollbar pb-1"
        role="tablist"
        aria-label="Product departments"
      >
        <button
          type="button"
          role="tab"
          aria-selected={selectedDepartment === 'All'}
          onClick={() => onSelectDepartment('All')}
          className={`min-h-[46px] shrink-0 px-3.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer ${
            selectedDepartment === 'All'
              ? 'bg-[#F2ECF9] dark:bg-[#2E2144] border-[#6B3FA0] dark:border-[#A77BE8] text-[#4C2978] dark:text-[#F5EFFB]'
              : 'bg-[#FFFFFF] dark:bg-[#1C1428] border-[#EAE3F3] dark:border-[#2F2442] text-[#5D4F6E] dark:text-[#B6A8CA] hover:border-[#C5B3DF] dark:hover:border-[#4F3B6E]'
          }`}
        >
          <LayoutGrid className="w-4 h-4" />
          <span>All</span>
        </button>

        {DEPARTMENTS.map((dept) => {
          const meta = DEPARTMENT_THUMBNAILS[dept];
          const active = selectedDepartment === dept;
          return (
            <button
              key={dept}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => onSelectDepartment(active ? 'All' : dept)}
              className={`min-h-[46px] shrink-0 pl-1.5 pr-3.5 py-1 rounded-xl border text-xs font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer ${
                active
                  ? 'bg-[#F2ECF9] dark:bg-[#2E2144] border-[#6B3FA0] dark:border-[#A77BE8] text-[#4C2978] dark:text-[#F5EFFB]'
                  : 'bg-[#FFFFFF] dark:bg-[#1C1428] border-[#EAE3F3] dark:border-[#2F2442] text-[#5D4F6E] dark:text-[#B6A8CA] hover:border-[#C5B3DF] dark:hover:border-[#4F3B6E]'
              }`}
            >
              <span className="w-8 h-8 rounded-lg bg-[#FAF8FC] dark:bg-[#261D36] overflow-hidden shrink-0 border border-[#EAE3F3] dark:border-[#2F2442]">
                <img
                  src={apiUrl(meta.image)}
                  alt=""
                  className="w-full h-full object-cover"
                />
              </span>
              <span>{meta.shortLabel}</span>
            </button>
          );
        })}
      </div>

      {/* Single compact editorial discovery card (hidden while searching or filtering) */}
      {showFeatureBanner && (
        <section
          aria-label="Featured department"
          className="rounded-2xl border border-[#EAE3F3] dark:border-[#2F2442] bg-[#F2ECF9]/75 dark:bg-[#1C1428] overflow-hidden grid grid-cols-1 md:grid-cols-[1.45fr_1fr] items-stretch"
        >
          <div className="p-4 md:p-6 flex flex-col justify-center space-y-2">
            <p className="text-xs font-semibold uppercase tracking-[0.08em] text-[#6B3FA0] dark:text-[#A77BE8]">
              Featured Electronics
            </p>
            <h1 className="text-xl md:text-2xl font-bold text-[#191124] dark:text-[#F5EFFB] leading-snug">
              Explore audio
            </h1>
            <p className="text-xs md:text-sm text-[#5D4F6E] dark:text-[#B6A8CA] max-w-md">
              Studio-reference open-back cans and active noise-cancelling wireless headphones.
            </p>
            <div className="pt-1 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => onSelectDepartment('Electronics')}
                className="min-h-[42px] px-4 rounded-xl bg-[#6B3FA0] hover:bg-[#59308A] dark:bg-[#A77BE8] dark:hover:bg-[#9362DC] text-white dark:text-[#120D1A] text-xs md:text-sm font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer"
              >
                <span>Shop Electronics</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => onOpenProduct('sony-wh1000xm3')}
                className="min-h-[42px] px-3.5 rounded-xl border border-[#D8CEE8] dark:border-[#3A2D50] bg-white/85 dark:bg-[#261D36] text-[#191124] dark:text-[#F5EFFB] text-xs md:text-sm font-medium hover:bg-white dark:hover:bg-[#2F2442] transition-colors cursor-pointer"
              >
                Sony WH-1000XM3
              </button>
            </div>
          </div>

          <div className="h-28 sm:h-36 md:h-48 bg-[#EAE6EE] dark:bg-[#221931] border-t md:border-t-0 md:border-l border-[#EAE3F3] dark:border-[#2F2442] overflow-hidden">
            <img
              src={apiUrl('/catalog-images/sony-wh1000xm3_0.jpg')}
              alt="Sony WH-1000XM3 Wireless Headphones"
              className="h-full w-full object-cover"
            />
          </div>
        </section>
      )}

      {/* Results Header */}
      <div className="flex items-center justify-between pt-1">
        <h2 className="text-base font-semibold text-[#191124] dark:text-[#F5EFFB]">
          {isSearching
            ? `Results for "${searchQuery.trim()}"`
            : selectedDepartment === 'All'
              ? 'Curated catalog'
              : selectedDepartment}
        </h2>
        <span className="text-xs text-[#5D4F6E] dark:text-[#B6A8CA] tabular-nums">
          {filteredProducts.length} {filteredProducts.length === 1 ? 'item' : 'items'}
        </span>
      </div>

      {/* Product Grid */}
      {filteredProducts.length === 0 ? (
        <div className="rounded-2xl border border-[#EAE3F3] dark:border-[#2F2442] bg-[#FFFFFF] dark:bg-[#1C1428] p-10 text-center space-y-3">
          <p className="text-base font-semibold text-[#191124] dark:text-[#F5EFFB]">
            No matching products found
          </p>
          <p className="text-sm text-[#5D4F6E] dark:text-[#B6A8CA]">
            Try another keyword or clear your active department filter.
          </p>
          <button
            type="button"
            onClick={onClearFilters}
            className="min-h-[44px] px-5 rounded-xl bg-[#6B3FA0] dark:bg-[#A77BE8] text-white dark:text-[#120D1A] text-sm font-semibold cursor-pointer"
          >
            Show all products
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3.5 md:gap-5">
          {filteredProducts.map((product) => {
            const wished = wishlist.includes(product.id);
            const agg = reviewAggregates[product.id];
            const hasRating = agg && agg.reviewCount > 0 && agg.averageRating !== null;

            return (
              <article
                key={product.id}
                className="group rounded-2xl border border-[#EAE3F3] dark:border-[#2F2442] bg-[#FFFFFF] dark:bg-[#1C1428] overflow-hidden flex flex-col transition-all hover:-translate-y-0.5 hover:shadow-md"
              >
                <div className="relative aspect-[4/3] bg-[#F7F4FB] dark:bg-[#241B33] border-b border-[#EAE3F3] dark:border-[#2F2442]">
                  <button
                    type="button"
                    onClick={() => onOpenProduct(product.id)}
                    aria-label={`View ${product.name}`}
                    className="w-full h-full block p-2.5 cursor-pointer"
                  >
                    <img
                      src={apiUrl(product.cachedImagePath)}
                      alt={product.name}
                      loading="lazy"
                      className="w-full h-full object-contain rounded-lg transition-transform duration-200 group-hover:scale-[1.02]"
                    />
                  </button>

                  <button
                    type="button"
                    onClick={() => onToggleWishlist(product.id)}
                    aria-label={wished ? `Remove ${product.name} from wishlist` : `Save ${product.name} to wishlist`}
                    aria-pressed={wished}
                    className={`absolute top-2 right-2 min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl border transition-colors cursor-pointer ${
                      wished
                        ? 'bg-[#F2ECF9] dark:bg-[#32234B] border-[#6B3FA0]/40 dark:border-[#A77BE8]/50 text-[#6B3FA0] dark:text-[#A77BE8]'
                        : 'bg-white/90 dark:bg-[#1C1428]/90 border-[#EAE3F3] dark:border-[#2F2442] text-[#5D4F6E] dark:text-[#B6A8CA] hover:text-[#6B3FA0] dark:hover:text-[#A77BE8]'
                    }`}
                  >
                    <Heart className={`w-4 h-4 ${wished ? 'fill-current' : ''}`} />
                  </button>
                </div>

                <div className="p-3.5 flex-1 flex flex-col justify-between gap-2.5">
                  <button
                    type="button"
                    onClick={() => onOpenProduct(product.id)}
                    className="text-left space-y-1 cursor-pointer"
                  >
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-[#6B3FA0] dark:text-[#A77BE8] truncate">
                      {product.brand}
                    </p>
                    <h3 className="text-sm font-semibold text-[#191124] dark:text-[#F5EFFB] line-clamp-2 leading-snug">
                      {product.name}
                    </h3>
                    {hasRating && (
                      <div className="inline-flex items-center gap-1 text-xs text-[#5D4F6E] dark:text-[#B6A8CA] pt-0.5">
                        <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                        <span className="font-medium tabular-nums text-[#191124] dark:text-[#F5EFFB]">
                          {agg.averageRating!.toFixed(1)}
                        </span>
                        <span>({agg.reviewCount})</span>
                      </div>
                    )}
                  </button>

                  <div className="flex items-center justify-between gap-2 pt-1">
                    <span className="text-base font-bold tabular-nums text-[#191124] dark:text-[#F5EFFB]">
                      {formatInrFromPaise(product.pricePaise)}
                    </span>

                    <button
                      type="button"
                      onClick={() => onAddToBag(product.id)}
                      disabled={!product.available}
                      aria-label={`Add ${product.name} to bag`}
                      className="min-h-[40px] px-3 rounded-xl bg-[#F2ECF9] hover:bg-[#E5DAF3] dark:bg-[#2A1F3E] dark:hover:bg-[#372952] text-[#4C2978] dark:text-[#E9DCFA] text-xs font-semibold inline-flex items-center gap-1 transition-colors disabled:opacity-40 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>{product.available ? 'Add' : 'Out'}</span>
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}

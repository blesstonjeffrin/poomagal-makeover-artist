import React, {useEffect, useMemo, useState} from 'react';
import {useSearchParams} from 'react-router-dom';
import {Heart, SlidersHorizontal, X} from 'lucide-react';
import {
  ALL_CRAFT_STYLES,
  ASSETS,
  PRODUCTS,
  SHOP_CATEGORY_TABS,
} from '../data/siteData';
import {ProductCraftStyle, ShopCategoryTab} from '../types';
import {formatINR, usePageMeta} from '../hooks/usePageMeta';
import {useStore} from '../context/StoreContext';
import {ProductCard} from '../components/ProductCard';
import {ImageWithFallback} from '../components/ImageWithFallback';
import {Reveal} from '../components/Reveal';

const SHOP_VISUAL_QUICKLINKS: {
  label: string;
  tab: ShopCategoryTab;
  craft?: ProductCraftStyle;
  image: string;
}[] = [
  {label: 'All Ornaments', tab: 'All Ornaments', image: ASSETS.jewelleryTrousseauSuite},
  {label: 'Bangles', tab: 'Bangles', image: ASSETS.jewelleryTempleGoldBangles},
  {label: 'Rings', tab: 'Rings', image: ASSETS.jewelleryTraditionalRings},
  {label: 'Earrings', tab: 'Earrings', image: ASSETS.jewelleryTempleJhumkas},
  {label: 'Necklaces', tab: 'Necklaces', image: ASSETS.jewelleryKundanNecklace},
  {label: 'Chains', tab: 'Chains', image: ASSETS.jewelleryRoyalPendant},
  {label: 'Bracelets', tab: 'Bracelets', image: ASSETS.jewelleryGoldBracelets},
  {label: 'Bridal Collection', tab: 'Bridal Collection', image: ASSETS.jewelleryBridalChoker},
  {label: 'Traditional', tab: 'Traditional Collection', image: ASSETS.jewelleryTraditionalAnklets},
  {label: 'Latest Arrivals', tab: 'Latest Arrivals', image: ASSETS.jewelleryVictorianDrops},
];

type SortOption = 'featured' | 'newest' | 'price-asc' | 'price-desc' | 'name-asc';

function resolveCategoryTab(raw: string | null): ShopCategoryTab {
  if (raw && SHOP_CATEGORY_TABS.includes(raw as ShopCategoryTab)) {
    return raw as ShopCategoryTab;
  }
  return 'All Ornaments';
}

export const ShopPage: React.FC = () => {
  usePageMeta(
    'Shop Ornaments & Jewellery | Poomagal Ornaments',
    'Browse handcrafted gold bangles, traditional rings, earrings, necklaces, chains, bracelets, anklets, and bridal ornaments at Poomagal Ornaments.'
  );

  const [searchParams, setSearchParams] = useSearchParams();
  const {wishlistIds} = useStore();

  const paramCat = searchParams.get('category');
  const paramCraft = searchParams.get('craft');
  const paramQuery = searchParams.get('q') ?? '';
  const paramSort = searchParams.get('sort');

  const [category, setCategory] = useState<ShopCategoryTab>(
    paramSort === 'newest' && !paramCat ? 'Latest Arrivals' : resolveCategoryTab(paramCat)
  );
  const [selectedCrafts, setSelectedCrafts] = useState<ProductCraftStyle[]>(
    paramCraft && ALL_CRAFT_STYLES.includes(paramCraft as ProductCraftStyle)
      ? [paramCraft as ProductCraftStyle]
      : []
  );
  const [inStockOnly, setInStockOnly] = useState(false);
  const [outOfStockOnly, setOutOfStockOnly] = useState(false);
  const [maxPrice, setMaxPrice] = useState(18000);
  const [searchQuery, setSearchQuery] = useState(paramQuery);
  const [sortBy, setSortBy] = useState<SortOption>(
    paramSort === 'newest' ? 'newest' : 'featured'
  );
  const [wishlistOnly, setWishlistOnly] = useState(
    searchParams.get('wishlist') === '1'
  );
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  useEffect(() => {
    const urlCat = searchParams.get('category');
    const urlSort = searchParams.get('sort');

    if (urlCat && SHOP_CATEGORY_TABS.includes(urlCat as ShopCategoryTab)) {
      setCategory(urlCat as ShopCategoryTab);
    } else if (urlSort === 'newest') {
      setCategory('Latest Arrivals');
    } else {
      setCategory('All Ornaments');
    }

    const urlCraft = searchParams.get('craft');
    if (urlCraft && ALL_CRAFT_STYLES.includes(urlCraft as ProductCraftStyle)) {
      setSelectedCrafts([urlCraft as ProductCraftStyle]);
    } else if (!urlCraft) {
      setSelectedCrafts([]);
    }

    const urlQ = searchParams.get('q');
    setSearchQuery(urlQ ?? '');

    if (urlSort === 'newest') {
      setSortBy('newest');
    }

    setWishlistOnly(searchParams.get('wishlist') === '1');
  }, [searchParams]);

  const handleSelectCategory = (tab: ShopCategoryTab) => {
    setWishlistOnly(false);
    setCategory(tab);
    const next = new URLSearchParams(searchParams);
    next.delete('wishlist');
    if (tab === 'All Ornaments') {
      next.delete('category');
      next.delete('sort');
    } else {
      next.set('category', tab);
    }
    setSearchParams(next, {replace: true});
  };

  const toggleCraft = (craft: ProductCraftStyle) => {
    setSelectedCrafts((prev) =>
      prev.includes(craft) ? prev.filter((c) => c !== craft) : [...prev, craft]
    );
  };

  const inStockCount = useMemo(
    () => PRODUCTS.filter((p) => p.inStock).length,
    []
  );
  const outOfStockCount = useMemo(
    () => PRODUCTS.filter((p) => !p.inStock).length,
    []
  );

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = PRODUCTS.filter((p) => {
      if (category === 'Latest Arrivals') {
        if (!p.isNewArrival) return false;
      } else if (category !== 'All Ornaments' && p.category !== category) {
        return false;
      }
      if (selectedCrafts.length > 0 && !selectedCrafts.includes(p.craftStyle))
        return false;
      if (inStockOnly && !outOfStockOnly && !p.inStock) return false;
      if (outOfStockOnly && !inStockOnly && p.inStock) return false;
      if (p.price > maxPrice) return false;
      if (wishlistOnly && !wishlistIds.includes(p.id)) return false;
      if (
        q &&
        !p.name.toLowerCase().includes(q) &&
        !p.category.toLowerCase().includes(q) &&
        !p.craftStyle.toLowerCase().includes(q) &&
        !p.description.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });

    const sorted = [...list];
    if (sortBy === 'newest') {
      sorted.sort((a, b) => Number(Boolean(b.isNewArrival)) - Number(Boolean(a.isNewArrival)));
    } else if (sortBy === 'price-asc') {
      sorted.sort((a, b) => a.price - b.price);
    } else if (sortBy === 'price-desc') {
      sorted.sort((a, b) => b.price - a.price);
    } else if (sortBy === 'name-asc') {
      sorted.sort((a, b) => a.name.localeCompare(b.name));
    }
    return sorted;
  }, [
    category,
    selectedCrafts,
    inStockOnly,
    outOfStockOnly,
    maxPrice,
    wishlistOnly,
    wishlistIds,
    searchQuery,
    sortBy,
  ]);

  const resetFilters = () => {
    setCategory('All Ornaments');
    setSelectedCrafts([]);
    setInStockOnly(false);
    setOutOfStockOnly(false);
    setMaxPrice(18000);
    setSearchQuery('');
    setSortBy('featured');
    setWishlistOnly(false);
    setSearchParams({}, {replace: true});
  };

  const SidebarContent = (
    <div className="space-y-7">
      <div className="flex items-center justify-between border-b border-[#D4AF72]/25 pb-3">
        <span className="text-xs font-semibold uppercase tracking-wider text-[#064E3B]">
          Filter Ornaments
        </span>
        <button
          type="button"
          onClick={resetFilters}
          className="text-xs text-[#0B6B50] hover:text-[#064E3B] underline underline-offset-4"
        >
          Reset
        </button>
      </div>

      {/* Availability */}
      <div className="space-y-3 border-b border-[#D4AF72]/25 pb-6">
        <p className="text-xs font-medium text-[#242424]">Availability</p>
        <label className="flex items-center justify-between text-xs text-[#242424]/75 cursor-pointer">
          <span className="flex items-center gap-2.5">
            <input
              type="checkbox"
              checked={inStockOnly}
              onChange={(e) => setInStockOnly(e.target.checked)}
              className="accent-[#064E3B] w-4 h-4"
            />
            In stock
          </span>
          <span className="tabular-nums">({inStockCount})</span>
        </label>
        <label className="flex items-center justify-between text-xs text-[#242424]/75 cursor-pointer">
          <span className="flex items-center gap-2.5">
            <input
              type="checkbox"
              checked={outOfStockOnly}
              onChange={(e) => setOutOfStockOnly(e.target.checked)}
              className="accent-[#064E3B] w-4 h-4"
            />
            Out of stock
          </span>
          <span className="tabular-nums">({outOfStockCount})</span>
        </label>
      </div>

      {/* Price Slider */}
      <div className="space-y-3 border-b border-[#D4AF72]/25 pb-6">
        <div className="flex items-center justify-between text-xs">
          <span className="font-medium text-[#242424]">Max Price</span>
          <span className="tabular-nums font-semibold text-[#064E3B]">
            Up to {formatINR(maxPrice)}
          </span>
        </div>
        <input
          type="range"
          min={800}
          max={18000}
          step={250}
          value={maxPrice}
          onChange={(e) => setMaxPrice(Number(e.target.value))}
          aria-label="Filter by maximum price"
          className="w-full accent-[#064E3B] cursor-pointer"
        />
        <div className="flex justify-between text-[11px] text-[#242424]/65 tabular-nums">
          <span>₹800</span>
          <span>₹18,000</span>
        </div>
      </div>

      {/* Craft & Finish */}
      <div className="space-y-3 border-b border-[#D4AF72]/25 pb-6">
        <p className="text-xs font-medium text-[#242424]">Craft &amp; Finish</p>
        <div className="space-y-2">
          {ALL_CRAFT_STYLES.map((craft) => (
            <label
              key={craft}
              className="flex items-center gap-2.5 text-xs text-[#242424]/75 cursor-pointer hover:text-[#064E3B]"
            >
              <input
                type="checkbox"
                checked={selectedCrafts.includes(craft)}
                onChange={() => toggleCraft(craft)}
                className="accent-[#064E3B] w-4 h-4"
              />
              <span>{craft}</span>
            </label>
          ))}
        </div>
      </div>

      {/* Saved Wishlist Filter */}
      <div>
        <button
          type="button"
          onClick={() => setWishlistOnly((w) => !w)}
          className={`w-full h-10 px-3.5 inline-flex items-center justify-center gap-2 text-xs font-medium border transition-colors ${
            wishlistOnly
              ? 'border-[#0B6B50] bg-[#FAF8F2] text-[#0B6B50]'
              : 'border-[#D4AF72]/35 bg-[#FFFFFF] text-[#242424]/75 hover:text-[#064E3B] hover:border-[#064E3B]'
          }`}
        >
          <Heart className="w-3.5 h-3.5" fill={wishlistOnly ? 'currentColor' : 'none'} />
          Saved Wishlist ({wishlistIds.length})
        </button>
      </div>
    </div>
  );

  return (
    <div className="bg-[#064E3B] text-[#FAF8F2] min-h-screen py-10 lg:py-16">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        {/* Promo Notice */}
        <div className="bg-[#033D2E] text-[#FAF8F2] px-6 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs border border-[#D4AF72]/40">
          <p className="text-[#D4AF72] font-medium">
            Poomagal Ornaments · Bridal, Traditional &amp; Fine Jewellery Storefront
          </p>
          <p>
            Apply welcome codes <span className="text-[#FFFFFF] font-semibold">POOMAGAL10</span> or{' '}
            <span className="text-[#FFFFFF] font-semibold">BRIDAL15</span> in your bag
          </p>
        </div>

        {/* Editorial Title */}
        <Reveal className="text-center max-w-3xl mx-auto space-y-3 py-2">
          <p className="text-xs tracking-widest uppercase text-[#D4AF72] font-medium">
            {wishlistOnly
              ? 'Saved Jewellery Wishlist'
              : category === 'All Ornaments'
                ? 'Complete Ornament Catalogue'
                : category}
          </p>
          <h1 className="font-serif text-4xl sm:text-5xl font-medium text-[#FFFFFF]">
            {wishlistOnly
              ? 'Your Saved Ornaments'
              : category === 'All Ornaments'
                ? 'Poomagal Ornaments Collection'
                : category}
          </h1>
          <p className="text-sm text-[#FAF8F2]/85 leading-relaxed">
            Explore handcrafted gold bangles, traditional rings, earrings, necklaces, chains, bracelets, anklets, and bridal trousseau sets with interactive filtering, quick view, and bag calculations.
          </p>
        </Reveal>

        {/* Visual Subcategory Thumbnail Strip */}
        <div className="flex items-center xl:justify-center gap-4 overflow-x-auto pb-2 no-scrollbar">
          {SHOP_VISUAL_QUICKLINKS.map((item) => {
            const isActive =
              !wishlistOnly &&
              category === item.tab &&
              (!item.craft ? selectedCrafts.length === 0 : selectedCrafts.includes(item.craft));
            return (
              <button
                key={item.label}
                type="button"
                onClick={() => {
                  setWishlistOnly(false);
                  setCategory(item.tab);
                  setSelectedCrafts(item.craft ? [item.craft] : []);
                  const next = new URLSearchParams();
                  if (item.tab !== 'All Ornaments') next.set('category', item.tab);
                  if (item.craft) next.set('craft', item.craft);
                  setSearchParams(next, {replace: true});
                }}
                className="group flex flex-col items-center gap-2 shrink-0"
              >
                <div
                  className={`w-16 h-16 sm:w-[74px] sm:h-[74px] rounded-full p-0.5 border-2 transition-all overflow-hidden bg-[#FFFFFF] ${
                    isActive
                      ? 'border-[#D4AF72] scale-105'
                      : 'border-[#D4AF72]/45 group-hover:border-[#FFFFFF]'
                  }`}
                >
                  <div className="w-full h-full rounded-full overflow-hidden">
                    <ImageWithFallback
                      src={item.image}
                      alt={item.label}
                      className="w-full h-full object-cover object-center transition-transform duration-500 group-hover:scale-110"
                    />
                  </div>
                </div>
                <span
                  className={`text-[11px] whitespace-nowrap ${
                    isActive ? 'font-semibold text-[#D4AF72]' : 'text-[#FAF8F2]/85'
                  }`}
                >
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>

        {/* Category Filter Strip */}
        <div className="flex items-center gap-2 overflow-x-auto pb-3 border-b border-[#D4AF72]/30 no-scrollbar">
          {SHOP_CATEGORY_TABS.map((cat) => {
            const active = category === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => handleSelectCategory(cat)}
                className={`px-4 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-[#FFFFFF] text-[#064E3B] font-semibold'
                    : 'bg-[#033D2E] border border-[#D4AF72]/35 text-[#FAF8F2] hover:bg-[#0B6B50]'
                }`}
              >
                {cat === 'All Ornaments' ? `All Ornaments (${PRODUCTS.length})` : cat}
              </button>
            );
          })}
        </div>

        {/* Main Sidebar + Grid Layout */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start text-[#242424]">
          {/* Desktop Sidebar */}
          <aside className="hidden lg:block lg:col-span-3 bg-[#FFFFFF] border border-[#D4AF72]/30 p-6 sticky top-24">
            {SidebarContent}
          </aside>

          {/* Product Column */}
          <div className="lg:col-span-9 space-y-6">
            {/* Toolbar */}
            <div className="flex flex-wrap items-center justify-between gap-4 bg-[#FFFFFF] border border-[#D4AF72]/30 px-4 py-3">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setMobileFiltersOpen((v) => !v)}
                  className="lg:hidden inline-flex items-center gap-2 px-3 py-2 border border-[#D4AF72]/40 text-xs font-medium text-[#064E3B]"
                >
                  <SlidersHorizontal className="w-3.5 h-3.5" />
                  Filters
                </button>
                <span className="text-xs text-[#242424]/70 tabular-nums">
                  {filteredProducts.length}{' '}
                  {filteredProducts.length === 1 ? 'ornament' : 'ornaments'}
                </span>
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className="inline-flex items-center gap-1 text-xs text-[#064E3B] bg-[#FAF8F2] px-2.5 py-1 border border-[#D4AF72]/40"
                  >
                    “{searchQuery}” <X className="w-3 h-3" />
                  </button>
                )}
              </div>

              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortOption)}
                aria-label="Sort ornaments"
                className="h-9 px-3 bg-[#FAF8F2] border border-[#D4AF72]/35 text-xs text-[#242424] focus:border-[#064E3B] focus:outline-none"
              >
                <option value="featured">Sort by: Featured</option>
                <option value="newest">Sort by: Latest Arrivals</option>
                <option value="price-asc">Price: Low to High</option>
                <option value="price-desc">Price: High to Low</option>
                <option value="name-asc">Alphabetically: A–Z</option>
              </select>
            </div>

            {mobileFiltersOpen && (
              <div className="lg:hidden bg-[#FFFFFF] border border-[#D4AF72]/30 p-5">
                {SidebarContent}
              </div>
            )}

            {filteredProducts.length === 0 ? (
              <div className="bg-[#FFFFFF] border border-[#D4AF72]/30 p-12 text-center space-y-4">
                <p className="font-serif text-2xl text-[#242424]">
                  No ornaments match your current filter selection
                </p>
                <p className="text-sm text-[#242424]/70">
                  Try widening your price range or resetting the craft filters.
                </p>
                <button
                  type="button"
                  onClick={resetFilters}
                  className="px-6 py-2.5 bg-[#064E3B] hover:bg-[#0B6B50] text-[#FFFFFF] text-xs font-medium transition-colors"
                >
                  Reset All Filters
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-6">
                {filteredProducts.map((product) => (
                  <ProductCard key={product.id} product={product} />
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

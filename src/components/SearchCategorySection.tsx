import React, {useEffect, useMemo, useRef, useState} from 'react';
import {Link, useNavigate} from 'react-router-dom';
import {Search, X} from 'lucide-react';
import {AnimatePresence, motion} from 'motion/react';
import {
  CATEGORY_RIBBON,
} from '../data/siteData';
import {useStore} from '../context/StoreContext';
import {formatINR} from '../hooks/usePageMeta';
import {useInViewOnce} from '../hooks/useScrollReveal';
import {ProductMedia} from './ProductMedia';
import {Reveal} from './Reveal';

export const SearchCategorySection: React.FC = () => {
  const {products, categoryTabs} = useStore();
  const [inlineSearch, setInlineSearch] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const searchContainerRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const {ref: catGridRef, visible: catsVisible} = useInViewOnce<HTMLDivElement>({
    threshold: 0.08,
    rootMargin: '0px 0px -24px 0px',
  });
  const navigate = useNavigate();

  const dropdownOpen = searchFocused && inlineSearch.trim().length > 0;

  useEffect(() => {
    const handleOutside = (e: MouseEvent | TouchEvent) => {
      if (
        searchContainerRef.current &&
        !searchContainerRef.current.contains(e.target as Node)
      ) {
        setSearchFocused(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSearchFocused(false);
        searchInputRef.current?.blur();
      }
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('touchstart', handleOutside, {passive: true});
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('touchstart', handleOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  const inlineResults = useMemo(() => {
    const q = inlineSearch.trim().toLowerCase();
    if (!q) return {products: [], categories: []};
    const activeProds = products.filter((p) => p.status !== 'inactive');
    return {
      products: activeProds
        .filter(
          (p) =>
            p.name.toLowerCase().includes(q) ||
            p.category.toLowerCase().includes(q) ||
            p.craftStyle.toLowerCase().includes(q) ||
            p.description.toLowerCase().includes(q)
        )
        .slice(0, 8),
      categories: categoryTabs
        .filter((cat) => cat.toLowerCase().includes(q))
        .slice(0, 6),
    };
  }, [products, categoryTabs, inlineSearch]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inlineSearch.trim()) return;
    setSearchFocused(false);
    navigate(`/shop?q=${encodeURIComponent(inlineSearch.trim())}`);
  };

  return (
    <section
      aria-label="Search and Jewellery Categories"
      className={`relative bg-[#064E3B] border-y border-[#C6A15B]/35 py-7 sm:py-9 ${
        dropdownOpen ? 'z-[35]' : 'z-20'
      }`}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6 sm:space-y-7">
        {/* Wide Rectangular Warm Cream Search Input (elevated stacking context above categories & ticker) */}
        <Reveal className="relative z-30">
          <div ref={searchContainerRef} className="relative max-w-4xl mx-auto w-full">
          <form
            onSubmit={handleSearchSubmit}
            className={`relative z-20 transition-shadow duration-200 ${
              searchFocused
                ? 'ring-1 ring-[#C6A15B] shadow-[0_14px_30px_-14px_rgba(2,44,34,0.65)]'
                : ''
            }`}
          >
            <Search
              className="w-4 h-4 text-[#064E3B] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none"
              strokeWidth={1.8}
            />
            <input
              ref={searchInputRef}
              type="search"
              value={inlineSearch}
              onFocus={() => setSearchFocused(true)}
              onChange={(e) => {
                setInlineSearch(e.target.value);
                setSearchFocused(true);
              }}
              placeholder="Search Gold Bangles, Traditional Rings, Earrings, Necklaces, Chains, Anklets..."
              aria-label="Search Gold Bangles, Traditional Rings, Earrings, Necklaces, Chains, Anklets"
              aria-expanded={dropdownOpen}
              aria-controls="inline-search-suggestions"
              className="w-full h-11 sm:h-12 pl-11 pr-28 bg-[#FAF8F2] border border-[#C6A15B] text-xs sm:text-sm text-[#242424] placeholder:text-[#242424]/60 focus:bg-[#FFFFFF] focus:border-[#C6A15B] focus:outline-none transition-colors duration-200"
            />
            {inlineSearch ? (
              <button
                type="button"
                onClick={() => {
                  setInlineSearch('');
                  searchInputRef.current?.focus();
                }}
                aria-label="Clear search"
                className="absolute right-24 top-1/2 -translate-y-1/2 p-1 text-[#242424]/60 hover:text-[#064E3B]"
              >
                <X className="w-4 h-4" />
              </button>
            ) : null}
            <button
              type="submit"
              className="absolute right-1.5 top-1.5 bottom-1.5 px-4 sm:px-5 bg-[#022C22] text-[#FFFFFF] text-[11px] sm:text-xs font-medium tracking-wide hover:bg-[#0B6B50] transition-colors"
            >
              Search
            </button>
          </form>

          {/* Instant Search Dropdown — Solid Opaque Panel Above Category Carousel & Sections */}
          <AnimatePresence>
            {dropdownOpen && (
              <motion.div
                id="inline-search-suggestions"
                role="region"
                aria-label="Search suggestions"
                initial={{opacity: 0, y: -6}}
                animate={{opacity: 1, y: 0}}
                exit={{opacity: 0, y: -4}}
                transition={{duration: 0.18, ease: [0.22, 1, 0.36, 1]}}
                className="absolute left-0 right-0 top-full mt-2 z-30 w-full isolate rounded-xl bg-[#FFFFFF] opacity-100 border border-[#C6A15B] shadow-[0_24px_48px_-12px_rgba(2,44,34,0.42)] overflow-hidden text-[#242424]"
              >
                <div className="bg-[#FAF8F2] border-b border-[#C6A15B]/35 px-4 sm:px-5 py-2.5 flex items-center justify-between gap-3">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-[#064E3B]">
                    Search Results for &ldquo;{inlineSearch.trim()}&rdquo;
                  </p>
                  <button
                    type="button"
                    onClick={() => setSearchFocused(false)}
                    className="inline-flex items-center gap-1 text-xs font-medium text-[#242424]/75 hover:text-[#064E3B]"
                  >
                    <span>Close</span>
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="max-h-[min(62vh,400px)] overflow-y-auto overflow-x-hidden overscroll-contain bg-[#FFFFFF] p-4 sm:p-5 grid grid-cols-1 md:grid-cols-12 gap-5 sm:gap-6">
                  <div className="md:col-span-7 space-y-2.5 min-w-0">
                    <p className="text-[11px] font-medium uppercase tracking-wider text-[#064E3B]">
                      Matching Ornaments ({inlineResults.products.length})
                    </p>
                    {inlineResults.products.length === 0 ? (
                      <p className="text-xs text-[#242424]/70 py-2">
                        No matching ornaments found. Try searching &ldquo;Bangles&rdquo;, &ldquo;Kundan&rdquo;, &ldquo;Ring&rdquo;, or &ldquo;Haram&rdquo;.
                      </p>
                    ) : (
                      <div className="space-y-1.5">
                        {inlineResults.products.map((prod) => (
                          <Link
                            key={prod.id}
                            to={`/shop/${prod.slug}`}
                            onClick={() => setSearchFocused(false)}
                            className="flex items-center gap-3 p-2 rounded-lg border border-transparent hover:border-[#C6A15B]/45 hover:bg-[#FAF8F2] transition-colors"
                          >
                            <div className="w-12 h-12 shrink-0 rounded-lg border border-[#C6A15B]/45 overflow-hidden bg-[#FAF8F2] p-1 flex items-center justify-center">
                              <ProductMedia
                                image={prod.image}
                                name={prod.name}
                                className="w-full h-full object-contain"
                              />
                            </div>
                            <div className="min-w-0 flex-1">
                              <p className="font-serif text-sm sm:text-base text-[#242424] leading-snug line-clamp-2">
                                {prod.name}
                              </p>
                              <p className="text-xs text-[#242424]/75 tabular-nums mt-0.5 flex flex-wrap items-center gap-x-2">
                                <span className="text-[#064E3B] font-medium">{prod.category}</span>
                                <span>·</span>
                                <span className="font-semibold text-[#242424]">{formatINR(prod.price)}</span>
                                {typeof prod.originalPrice === 'number' &&
                                  prod.originalPrice > prod.price && (
                                    <span className="line-through text-[#242424]/45">
                                      {formatINR(prod.originalPrice)}
                                    </span>
                                  )}
                              </p>
                            </div>
                          </Link>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="md:col-span-5 space-y-2.5 min-w-0 md:border-l md:border-[#C6A15B]/25 md:pl-5">
                    <p className="text-[11px] font-medium uppercase tracking-wider text-[#064E3B]">
                      Collections &amp; Categories
                    </p>
                    {inlineResults.categories.length === 0 ? (
                      <div className="flex flex-wrap gap-2 pt-1">
                        {['Bangles', 'Rings', 'Earrings', 'Necklaces', 'Chains', 'Bracelets'].map((cat) => (
                          <Link
                            key={cat}
                            to={`/shop?category=${encodeURIComponent(cat)}`}
                            onClick={() => setSearchFocused(false)}
                            className="px-3 py-1.5 rounded-md bg-[#FAF8F2] border border-[#C6A15B]/45 text-xs text-[#242424] hover:border-[#064E3B] hover:text-[#064E3B] transition-colors"
                          >
                            {cat}
                          </Link>
                        ))}
                      </div>
                    ) : (
                      <div className="space-y-2">
                        {inlineResults.categories.map((cat) => (
                          <Link
                            key={cat}
                            to={
                              cat === 'All Ornaments'
                                ? '/shop'
                                : `/shop?category=${encodeURIComponent(cat)}`
                            }
                            onClick={() => setSearchFocused(false)}
                            className="flex items-center justify-between gap-2 p-2.5 rounded-lg bg-[#FAF8F2] border border-[#C6A15B]/45 hover:border-[#064E3B] transition-colors"
                          >
                            <span className="font-serif text-sm sm:text-base text-[#242424] truncate">
                              {cat}
                            </span>
                            <span className="text-[11px] text-[#064E3B] font-medium shrink-0">
                              Browse Collection
                            </span>
                          </Link>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
          </div>
        </Reveal>

        {/* 10 Clickable Jewellery Category Thumbnails */}
        <div
          ref={catGridRef}
          className="relative z-10 grid grid-rows-2 grid-flow-col auto-cols-[minmax(84px,1fr)] gap-3 overflow-x-auto pb-1 no-scrollbar sm:grid-rows-none sm:grid-flow-row sm:grid-cols-5 sm:overflow-visible lg:grid-cols-10 sm:gap-4"
        >
          {CATEGORY_RIBBON.map((item, idx) => (
            <div
              key={item.label}
              style={
                catsVisible && idx > 0
                  ? {transitionDelay: `${idx * 45}ms`}
                  : undefined
              }
              className={`transition-[opacity,transform] duration-[500ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${
                catsVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4'
              }`}
            >
              <Link
                to={item.to}
                className="group flex flex-col items-center gap-2 text-center"
              >
                <div className="w-16 h-16 sm:w-[72px] sm:h-[72px] lg:w-full lg:max-w-[78px] lg:h-auto aspect-square rounded-xl p-0.5 border border-[#C6A15B] bg-[#FAF8F2] shadow-[0_10px_24px_-12px_rgba(2,44,34,0.45)] overflow-hidden transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:-translate-y-1 group-hover:border-[#D4AF72] group-hover:ring-1 group-hover:ring-[#D4AF72]/70 group-hover:shadow-[0_14px_28px_-12px_rgba(212,175,114,0.45)]">
                  <div className="w-full h-full rounded-[10px] overflow-hidden bg-[#FAF8F2]">
                    <ProductMedia
                      image={item.image}
                      name={item.label}
                      imageFocus="object-center"
                      className="w-full h-full object-cover transition-transform duration-[350ms] ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.06]"
                    />
                  </div>
                </div>
                <span className="text-[11px] font-medium text-[#FAF8F2] group-hover:text-[#D4AF72] leading-tight transition-colors">
                  {item.label}
                </span>
              </Link>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};

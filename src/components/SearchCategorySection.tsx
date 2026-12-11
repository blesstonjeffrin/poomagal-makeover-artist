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
  const {ref: catGridRef, visible: catsVisible} = useInViewOnce<HTMLDivElement>({
    threshold: 0.08,
    rootMargin: '0px 0px -24px 0px',
  });
  const navigate = useNavigate();

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (
        searchContainerRef.current &&
        !searchContainerRef.current.contains(e.target as Node)
      ) {
        setSearchFocused(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const inlineResults = useMemo(() => {
    const q = inlineSearch.trim().toLowerCase();
    if (!q) return {products: [], categories: []};
    return {
      products: products.filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.category.toLowerCase().includes(q) ||
          p.craftStyle.toLowerCase().includes(q) ||
          p.description.toLowerCase().includes(q)
      ).slice(0, 4),
      categories: categoryTabs.filter((cat) =>
        cat.toLowerCase().includes(q)
      ).slice(0, 4),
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
      className="bg-[#064E3B] border-y border-[#C6A15B]/35 py-7 sm:py-9"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6 sm:space-y-7">
        {/* Wide Rectangular Warm Cream Search Input */}
        <Reveal>
          <div ref={searchContainerRef} className="relative max-w-4xl mx-auto w-full">
          <form
            onSubmit={handleSearchSubmit}
            className={`relative transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
              searchFocused
                ? 'scale-[1.006] shadow-[0_14px_30px_-14px_rgba(2,44,34,0.55)]'
                : 'scale-100'
            }`}
          >
            <Search
              className="w-4 h-4 text-[#064E3B] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none"
              strokeWidth={1.8}
            />
            <input
              type="search"
              value={inlineSearch}
              onFocus={() => setSearchFocused(true)}
              onChange={(e) => {
                setInlineSearch(e.target.value);
                setSearchFocused(true);
              }}
              placeholder="Search Gold Bangles, Traditional Rings, Earrings, Necklaces, Chains, Anklets..."
              aria-label="Search Gold Bangles, Traditional Rings, Earrings, Necklaces, Chains, Anklets"
              className="w-full h-11 sm:h-12 pl-11 pr-28 bg-[#FAF8F2] border border-[#C6A15B] text-xs sm:text-sm text-[#242424] placeholder:text-[#242424]/60 focus:bg-[#FFFFFF] focus:border-[#C6A15B] focus:outline-none transition-all duration-300"
            />
            {inlineSearch ? (
              <button
                type="button"
                onClick={() => setInlineSearch('')}
                aria-label="Clear search"
                className="absolute right-24 top-1/2 -translate-y-1/2 p-1 text-[#242424]/60 hover:text-[#064E3B]"
              >
                <X className="w-4 h-4" />
              </button>
            ) : null}
            <button
              type="submit"
              className="absolute right-1.5 top-1.5 bottom-1.5 px-5 bg-[#022C22] text-[#FFFFFF] text-[11px] sm:text-xs font-medium tracking-wide hover:bg-[#0B6B50] transition-colors"
            >
              Search
            </button>
          </form>

          {/* Instant Search Dropdown */}
          <AnimatePresence>
            {searchFocused && inlineSearch.trim().length > 0 && (
              <motion.div
                initial={{opacity: 0, y: -8}}
                animate={{opacity: 1, y: 0}}
                exit={{opacity: 0, y: -6}}
                transition={{duration: 0.2, ease: [0.22, 1, 0.36, 1]}}
                className="absolute left-0 right-0 top-13 z-30 bg-[#FFFFFF] border border-[#C6A15B]/60 shadow-xl p-5 grid grid-cols-1 md:grid-cols-2 gap-6 text-[#242424]"
              >
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <p className="text-[11px] font-medium uppercase tracking-wider text-[#064E3B]">
                      Matching Ornaments
                    </p>
                    <button
                      type="button"
                      onClick={() => setSearchFocused(false)}
                      className="text-xs text-[#242424]/70 hover:text-[#064E3B]"
                    >
                      Close
                    </button>
                  </div>
                  {inlineResults.products.length === 0 ? (
                    <p className="text-xs text-[#242424]/70">No matching ornaments found.</p>
                  ) : (
                    <div className="space-y-2">
                      {inlineResults.products.map((prod) => (
                        <Link
                          key={prod.id}
                          to={`/shop/${prod.slug}`}
                          onClick={() => setSearchFocused(false)}
                          className="flex items-center gap-3 p-2 hover:bg-[#FAF8F2] transition-colors"
                        >
                          <div className="w-11 h-11 shrink-0 border border-[#C6A15B]/45 overflow-hidden bg-[#FAF8F2]">
                            <ProductMedia
                              image={prod.image}
                              name={prod.name}
                            />
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="font-serif text-base text-[#242424] truncate">
                              {prod.name}
                            </p>
                            <p className="text-xs text-[#242424]/70 tabular-nums">
                              {prod.category} · {formatINR(prod.price)}
                            </p>
                          </div>
                        </Link>
                      ))}
                    </div>
                  )}
                </div>

                <div className="space-y-2.5">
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
                          className="px-3 py-1.5 bg-[#FAF8F2] border border-[#C6A15B]/45 text-xs text-[#242424] hover:border-[#064E3B] hover:text-[#064E3B]"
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
                          className="flex items-center justify-between p-2.5 bg-[#FAF8F2] border border-[#C6A15B]/45 hover:border-[#064E3B] transition-colors"
                        >
                          <span className="font-serif text-base text-[#242424]">{cat}</span>
                          <span className="text-xs text-[#064E3B] font-medium">Browse Collection</span>
                        </Link>
                      ))}
                    </div>
                  )}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
          </div>
        </Reveal>

        {/* 10 Clickable Jewellery Category Thumbnails */}
        <div
          ref={catGridRef}
          className="grid grid-rows-2 grid-flow-col auto-cols-[minmax(84px,1fr)] gap-3 overflow-x-auto pb-1 no-scrollbar sm:grid-rows-none sm:grid-flow-row sm:grid-cols-5 sm:overflow-visible lg:grid-cols-10 sm:gap-4"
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

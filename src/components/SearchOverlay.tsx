import React, {useEffect, useMemo, useRef, useState} from 'react';
import {Link} from 'react-router-dom';
import {AnimatePresence, motion} from 'motion/react';
import {ArrowRight, Search, X} from 'lucide-react';
import {useStore} from '../context/StoreContext';
import {formatINR} from '../hooks/usePageMeta';
import {ProductMedia} from './ProductMedia';

export const SearchOverlay: React.FC = () => {
  const {products, categoryTabs, isSearchOpen, setSearchOpen} = useStore();
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isSearchOpen) {
      window.setTimeout(() => inputRef.current?.focus(), 60);
      const onKey = (e: KeyboardEvent) => {
        if (e.key === 'Escape') setSearchOpen(false);
      };
      document.addEventListener('keydown', onKey);
      return () => document.removeEventListener('keydown', onKey);
    } else {
      setQuery('');
    }
  }, [isSearchOpen, setSearchOpen]);

  const {matchedProducts, matchedCategories} = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) {
      return {
        matchedProducts: products.slice(0, 6),
        matchedCategories: categoryTabs.filter((c) => c !== 'All Ornaments'),
      };
    }
    return {
      matchedProducts: products.filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.category.toLowerCase().includes(q) ||
          p.craftStyle.toLowerCase().includes(q) ||
          p.description.toLowerCase().includes(q)
      ),
      matchedCategories: categoryTabs.filter(
        (c) => c !== 'All Ornaments' && c.toLowerCase().includes(q)
      ),
    };
  }, [products, categoryTabs, query]);

  return (
    <AnimatePresence>
      {isSearchOpen && (
        <motion.div
          initial={{opacity: 0}}
          animate={{opacity: 1}}
          exit={{opacity: 0}}
          transition={{duration: 0.2}}
          className="fixed inset-0 z-50 bg-[#033D2E]/50 backdrop-blur-xs flex items-start justify-center pt-10 sm:pt-20 px-4"
          onClick={() => setSearchOpen(false)}
        >
          <motion.div
            initial={{opacity: 0, y: -12}}
            animate={{opacity: 1, y: 0}}
            exit={{opacity: 0, y: -12}}
            transition={{duration: 0.22, ease: [0.16, 1, 0.3, 1]}}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-3xl bg-[#FFFFFF] border border-[#D4AF72]/40 shadow-xl overflow-hidden"
          >
            <div className="flex items-center gap-3 px-5 py-4 border-b border-[#D4AF72]/25">
              <Search className="w-5 h-5 text-[#064E3B] shrink-0" />
              <input
                ref={inputRef}
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search Bangles, Rings, Earrings, Necklaces, Chains, Bracelets, Anklets..."
                className="flex-1 bg-transparent text-sm sm:text-base text-[#242424] placeholder:text-[#242424]/50 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setSearchOpen(false)}
                aria-label="Close search"
                className="w-9 h-9 inline-flex items-center justify-center text-[#242424]/70 hover:text-[#064E3B]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="max-h-[68vh] overflow-y-auto p-6 space-y-8">
              <div>
                <div className="flex items-center justify-between mb-3">
                  <h3 className="text-xs font-medium tracking-wider uppercase text-[#0B6B50]">
                    {query ? 'Matching Ornaments & Jewellery' : 'Featured Jewellery Pieces'}
                  </h3>
                  <Link
                    to="/shop"
                    onClick={() => setSearchOpen(false)}
                    className="text-xs text-[#064E3B] hover:text-[#0B6B50] inline-flex items-center gap-1 font-medium"
                  >
                    All Ornaments <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
                {matchedProducts.length === 0 ? (
                  <p className="text-sm text-[#242424]/70">No ornaments matched &ldquo;{query}&rdquo;.</p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {matchedProducts.map((product) => (
                      <Link
                        key={product.id}
                        to={`/shop/${product.slug}`}
                        onClick={() => setSearchOpen(false)}
                        className="flex items-center gap-3 p-2.5 border border-[#D4AF72]/30 bg-[#FAF8F2] hover:border-[#064E3B] transition-colors"
                      >
                        <div className="w-12 h-12 shrink-0 rounded-md overflow-hidden bg-[#FFFFFF] border border-[#D4AF72]/25 p-1 flex items-center justify-center">
                          <ProductMedia
                            image={product.image}
                            name={product.name}
                            className="w-full h-full object-contain"
                          />
                        </div>
                        <div className="min-w-0">
                          <p className="font-serif text-base text-[#242424] truncate">
                            {product.name}
                          </p>
                          <p className="text-xs text-[#242424]/70 truncate tabular-nums">
                            {product.category} · {formatINR(product.price)}
                          </p>
                        </div>
                      </Link>
                    ))}
                  </div>
                )}
              </div>

              <div>
                <div className="flex items-center justify-between mb-3">
                  <h3 className="text-xs font-medium tracking-wider uppercase text-[#0B6B50]">
                    {query ? 'Matching Categories' : 'Browse by Ornament Category'}
                  </h3>
                  <Link
                    to="/shop?category=Latest%20Arrivals"
                    onClick={() => setSearchOpen(false)}
                    className="text-xs text-[#064E3B] hover:text-[#0B6B50] inline-flex items-center gap-1 font-medium"
                  >
                    Latest Arrivals <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
                {matchedCategories.length === 0 ? (
                  <p className="text-sm text-[#242424]/70">No categories matched &ldquo;{query}&rdquo;.</p>
                ) : (
                  <div className="flex flex-wrap gap-2.5">
                    {matchedCategories.map((cat) => (
                      <Link
                        key={cat}
                        to={`/shop?category=${encodeURIComponent(cat)}`}
                        onClick={() => setSearchOpen(false)}
                        className="px-4 py-2 border border-[#D4AF72]/35 bg-[#FAF8F2] text-xs font-medium text-[#242424] hover:bg-[#064E3B] hover:border-[#064E3B] hover:text-[#FFFFFF] transition-colors"
                      >
                        {cat}
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

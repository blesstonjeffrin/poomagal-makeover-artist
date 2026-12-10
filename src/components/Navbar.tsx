import React, {useEffect, useMemo, useRef, useState} from 'react';
import {Link, NavLink, useLocation, useNavigate} from 'react-router-dom';
import {ChevronDown, Heart, Menu, Search, ShoppingBag, X} from 'lucide-react';
import {AnimatePresence, motion} from 'motion/react';
import {useStore} from '../context/StoreContext';
import {
  ASSETS,
  BUSINESS_INFO,
  CATEGORY_RIBBON,
  PRODUCTS,
  SHOP_CATEGORY_TABS,
} from '../data/siteData';
import {formatINR} from '../hooks/usePageMeta';
import {ImageWithFallback} from './ImageWithFallback';
import {ProductMedia} from './ProductMedia';

const NAV_LINKS = [
  {label: 'Collections', to: '/shop?category=Bridal%20Collection', hasMenu: 'collections' as const},
  {label: 'Shop', to: '/shop', hasMenu: 'shop' as const},
  {label: 'Lookbook', to: '/gallery', hasMenu: null},
  {label: 'About', to: '/about', hasMenu: null},
  {label: 'Contact', to: '/contact', hasMenu: null},
];

export const Navbar: React.FC = () => {
  const [showAnnouncement, setShowAnnouncement] = useState(true);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [activeDropdown, setActiveDropdown] = useState<'collections' | 'shop' | null>(
    null
  );
  const [inlineSearch, setInlineSearch] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [cartAnimKey, setCartAnimKey] = useState(0);

  const {cartCount, wishlistIds, setCartOpen, setSearchOpen} = useStore();
  const prevCartCountRef = useRef(cartCount);
  const searchContainerRef = useRef<HTMLDivElement>(null);
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    if (cartCount > prevCartCountRef.current) {
      setCartAnimKey((k) => k + 1);
    }
    prevCartCountRef.current = cartCount;
  }, [cartCount]);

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

  React.useEffect(() => {
    setMobileOpen(false);
    setActiveDropdown(null);
    setSearchFocused(false);
  }, [location.pathname, location.search]);

  const inlineResults = useMemo(() => {
    const q = inlineSearch.trim().toLowerCase();
    if (!q) return {products: [], categories: []};
    return {
      products: PRODUCTS.filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.category.toLowerCase().includes(q) ||
          p.craftStyle.toLowerCase().includes(q) ||
          p.description.toLowerCase().includes(q)
      ).slice(0, 4),
      categories: SHOP_CATEGORY_TABS.filter((cat) =>
        cat.toLowerCase().includes(q)
      ).slice(0, 4),
    };
  }, [inlineSearch]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inlineSearch.trim()) return;
    setSearchFocused(false);
    navigate(`/shop?q=${encodeURIComponent(inlineSearch.trim())}`);
  };

  return (
    <>
      {showAnnouncement && (
        <div className="bg-[#033D2E] text-[#FAF8F2] text-xs py-2 px-4 border-b border-[#D4AF72]/30">
          <div className="max-w-7xl mx-auto flex items-center justify-between gap-4">
            <span className="hidden sm:inline text-[#D4AF72] whitespace-nowrap shrink-0">
              Vadakovai, Coimbatore
            </span>
            <p className="text-center flex-1 truncate tracking-wide">
              Handcrafted Bridal &amp; Traditional Ornaments · Complimentary Velvet Keepsake Box Over ₹3,500
            </p>
            <button
              type="button"
              onClick={() => setShowAnnouncement(false)}
              aria-label="Dismiss announcement"
              className="p-1 text-[#D4AF72] hover:text-[#FFFFFF] transition-colors shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      <header
        onMouseLeave={() => setActiveDropdown(null)}
        className="sticky top-0 z-40 h-16 bg-[#064E3B]/96 backdrop-blur-md border-b border-[#D4AF72]/35"
      >
        <div className="max-w-7xl mx-auto h-full px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-8">
          {/* Zone 1: Single-line Brand Wordmark */}
          <Link
            to="/"
            className="font-serif text-2xl sm:text-[28px] font-semibold tracking-tight text-[#FFFFFF] whitespace-nowrap shrink-0"
          >
            {BUSINESS_INFO.shortName}
          </Link>

          {/* Zone 2: 5 concise single-line links with luxury Mega-Menu */}
          <nav
            aria-label="Primary Navigation"
            className="hidden lg:flex items-center gap-7 text-sm font-medium text-[#FAF8F2]/85 h-full"
          >
            {NAV_LINKS.map((item) => (
              <div
                key={item.label}
                onMouseEnter={() => setActiveDropdown(item.hasMenu)}
                className="h-full flex items-center"
              >
                <NavLink
                  to={item.to}
                  end={item.to === '/shop'}
                  className={({isActive}) =>
                    `relative py-1 inline-flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors hover:text-[#D4AF72] after:absolute after:left-0 after:right-0 after:-bottom-0.5 after:h-px after:bg-[#D4AF72] after:origin-left after:transition-transform after:duration-300 after:ease-out ${
                      isActive
                        ? 'text-[#FFFFFF] font-semibold after:scale-x-100'
                        : 'after:scale-x-0 hover:after:scale-x-100'
                    }`
                  }
                >
                  {item.label}
                  {item.hasMenu && (
                    <ChevronDown
                      className={`w-3.5 h-3.5 transition-transform duration-200 ${
                        activeDropdown === item.hasMenu ? 'rotate-180 text-[#D4AF72]' : ''
                      }`}
                    />
                  )}
                </NavLink>
              </div>
            ))}
          </nav>

          {/* Zone 3: Search, Wishlist, Shopping Bag & Primary CTA */}
          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              aria-label="Search ornaments and collections"
              className="w-10 h-10 inline-flex items-center justify-center text-[#FAF8F2] hover:text-[#D4AF72] hover:bg-[#0B6B50]/60 transition-colors shrink-0"
            >
              <Search className="w-[18px] h-[18px]" strokeWidth={1.6} />
            </button>

            <Link
              to="/shop?wishlist=1"
              aria-label={`View wishlist (${wishlistIds.length} saved)`}
              className="relative w-10 h-10 inline-flex items-center justify-center text-[#FAF8F2] hover:text-[#D4AF72] hover:bg-[#0B6B50]/60 transition-colors shrink-0"
            >
              <Heart className="w-[18px] h-[18px]" strokeWidth={1.6} />
              {wishlistIds.length > 0 && (
                <span className="absolute top-1.5 right-1 min-w-[16px] h-4 px-1 rounded-full bg-[#D4AF72] text-[#033D2E] text-[10px] font-semibold tabular-nums flex items-center justify-center">
                  {wishlistIds.length}
                </span>
              )}
            </Link>

            <button
              type="button"
              onClick={() => setCartOpen(true)}
              aria-label={`Open shopping bag (${cartCount} items)`}
              className="group/navcart relative w-10 h-10 inline-flex items-center justify-center text-[#FAF8F2] hover:text-[#D4AF72] hover:bg-[#0B6B50]/60 transition-colors shrink-0"
            >
              <ShoppingBag
                key={`bag-${cartAnimKey}`}
                className={`w-[18px] h-[18px] transition-transform duration-200 group-hover/navcart:scale-105 ${
                  cartAnimKey > 0 ? 'animate-cart-bounce' : ''
                }`}
                strokeWidth={1.6}
              />
              {cartCount > 0 && (
                <span
                  key={`badge-${cartCount}`}
                  className={`absolute top-1.5 right-1 min-w-[16px] h-4 px-1 rounded-full bg-[#FFFFFF] text-[#064E3B] text-[10px] font-semibold tabular-nums flex items-center justify-center ${
                    cartAnimKey > 0 ? 'animate-badge-pop' : ''
                  }`}
                >
                  {cartCount}
                </span>
              )}
            </button>

            <Link
              to="/shop?category=Bridal%20Collection"
              className="hidden sm:inline-flex items-center justify-center px-5 py-2.5 text-xs font-medium tracking-wide bg-[#0B6B50] border border-[#D4AF72]/55 text-[#FFFFFF] hover:bg-[#033D2E] transition-colors whitespace-nowrap shrink-0"
            >
              Bridal Edit
            </Link>

            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open mobile menu"
              className="lg:hidden w-10 h-10 inline-flex items-center justify-center text-[#FAF8F2] hover:bg-[#0B6B50]/60 transition-colors shrink-0"
            >
              <Menu className="w-5 h-5" strokeWidth={1.6} />
            </button>
          </div>
        </div>

        {/* Desktop Editorial Mega-Menu Dropdown */}
        <AnimatePresence>
          {activeDropdown && (
            <motion.div
              initial={{opacity: 0, y: -6}}
              animate={{opacity: 1, y: 0}}
              exit={{opacity: 0, y: -6}}
              transition={{duration: 0.18, ease: [0.16, 1, 0.3, 1]}}
              className="hidden lg:block absolute left-0 right-0 top-16 bg-[#FFFFFF] border-b border-[#D4AF72]/35 shadow-[0_24px_48px_-16px_rgba(3,61,46,0.14)]"
            >
              {activeDropdown === 'collections' ? (
                <div className="max-w-7xl mx-auto px-8 py-8 grid grid-cols-12 gap-8">
                  <div className="col-span-3 space-y-3">
                    <p className="text-xs font-medium text-[#0B6B50]">
                      Signature Collections
                    </p>
                    <ul className="space-y-2 text-sm text-[#242424]">
                      <li>
                        <Link to="/shop?category=Bridal%20Collection" className="hover:text-[#064E3B]">
                          Bridal Collection
                        </Link>
                      </li>
                      <li>
                        <Link to="/shop?category=Traditional%20Collection" className="hover:text-[#064E3B]">
                          Traditional Collection
                        </Link>
                      </li>
                      <li>
                        <Link to="/shop?category=Latest%20Arrivals" className="hover:text-[#064E3B]">
                          Latest Arrivals
                        </Link>
                      </li>
                      <li>
                        <Link to="/shop" className="hover:text-[#064E3B]">
                          All Ornaments
                        </Link>
                      </li>
                    </ul>
                  </div>
                  <div className="col-span-3 space-y-3">
                    <p className="text-xs font-medium text-[#0B6B50]">
                      By Craft &amp; Heritage
                    </p>
                    <ul className="space-y-2 text-sm text-[#242424]">
                      <li>
                        <Link to="/shop?craft=Jadau%20Kundan" className="hover:text-[#064E3B]">
                          Jadau Kundan Heirlooms
                        </Link>
                      </li>
                      <li>
                        <Link to="/shop?craft=Victorian%20Polki" className="hover:text-[#064E3B]">
                          Victorian Polki Sets
                        </Link>
                      </li>
                      <li>
                        <Link to="/shop?craft=Temple%20Gold" className="hover:text-[#064E3B]">
                          22K Temple Gold Finish
                        </Link>
                      </li>
                      <li>
                        <Link to="/shop?craft=Antique%20Kemp" className="hover:text-[#064E3B]">
                          Antique Kemp Jewellery
                        </Link>
                      </li>
                    </ul>
                  </div>
                  <div className="col-span-6 bg-[#FAF8F2] border border-[#D4AF72]/35 p-4 grid grid-cols-12 gap-5 items-center">
                    <div className="col-span-5 aspect-[4/3] overflow-hidden bg-[#FAF8F2] border border-[#D4AF72]/25">
                      <ImageWithFallback
                        src={ASSETS.jewelleryBridalChoker}
                        alt="South Indian bridal ornaments and temple choker"
                        className="w-full h-full object-cover object-center"
                      />
                    </div>
                    <div className="col-span-7 space-y-2.5">
                      <p className="text-xs text-[#0B6B50]">Coimbatore Showroom</p>
                      <p className="font-serif text-2xl text-[#242424]">
                        Curated Bridal Ornaments
                      </p>
                      <p className="text-xs text-[#242424]/75 leading-relaxed">
                        Explore temple chokers, long Kundan harams, gold bangles, and anklets coordinated for every ceremony.
                      </p>
                      <Link
                        to="/shop?category=Bridal%20Collection"
                        className="inline-block text-xs font-medium text-[#064E3B] underline underline-offset-4 pt-1 hover:text-[#0B6B50]"
                      >
                        Explore Bridal Collection
                      </Link>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="max-w-7xl mx-auto px-8 py-8 grid grid-cols-12 gap-8">
                  <div className="col-span-3 space-y-3">
                    <p className="text-xs font-medium text-[#0B6B50]">
                      Neckwear &amp; Ear Adornments
                    </p>
                    <ul className="space-y-2 text-sm text-[#242424]">
                      <li>
                        <Link to="/shop?category=Necklaces" className="hover:text-[#064E3B]">
                          Necklaces &amp; Long Harams
                        </Link>
                      </li>
                      <li>
                        <Link to="/shop?category=Chains" className="hover:text-[#064E3B]">
                          Gold &amp; Pearl Chains
                        </Link>
                      </li>
                      <li>
                        <Link to="/shop?category=Earrings" className="hover:text-[#064E3B]">
                          Chandbali, Jhumkas &amp; Studs
                        </Link>
                      </li>
                      <li>
                        <Link to="/shop?category=Bridal%20Collection" className="hover:text-[#064E3B]">
                          Bridal Chokers &amp; Trousseau
                        </Link>
                      </li>
                    </ul>
                  </div>
                  <div className="col-span-3 space-y-3">
                    <p className="text-xs font-medium text-[#0B6B50]">
                      Hand, Wrist &amp; Traditional
                    </p>
                    <ul className="space-y-2 text-sm text-[#242424]">
                      <li>
                        <Link to="/shop?category=Bangles" className="hover:text-[#064E3B]">
                          Gold &amp; Kundan Bangles
                        </Link>
                      </li>
                      <li>
                        <Link to="/shop?category=Rings" className="hover:text-[#064E3B]">
                          Traditional &amp; Vanki Rings
                        </Link>
                      </li>
                      <li>
                        <Link to="/shop?category=Bracelets" className="hover:text-[#064E3B]">
                          Polki &amp; Tennis Bracelets
                        </Link>
                      </li>
                      <li>
                        <Link to="/shop?category=Traditional%20Collection" className="hover:text-[#064E3B]">
                          Anklets &amp; Maangtikka
                        </Link>
                      </li>
                    </ul>
                  </div>
                  <div className="col-span-6 bg-[#FAF8F2] border border-[#D4AF72]/35 p-4 grid grid-cols-12 gap-5 items-center">
                    <div className="col-span-5 aspect-[4/3] overflow-hidden bg-[#FAF8F2] border border-[#D4AF72]/25">
                      <ImageWithFallback
                        src={ASSETS.jewelleryTrousseauSuite}
                        alt="Poomagal Ornaments Bridal Jewellery Trousseau"
                        className="w-full h-full object-cover object-center"
                      />
                    </div>
                    <div className="col-span-7 space-y-2.5">
                      <p className="text-xs text-[#0B6B50]">Poomagal Ornaments</p>
                      <p className="font-serif text-2xl text-[#242424]">
                        Fine Jewellery &amp; Bridal Edit
                      </p>
                      <p className="text-xs text-[#242424]/75 leading-relaxed">
                        Apply code BRIDAL15 in your shopping bag for a 15% bridal trousseau welcome offer.
                      </p>
                      <Link
                        to="/shop"
                        className="inline-block text-xs font-medium text-[#064E3B] underline underline-offset-4 pt-1 hover:text-[#0B6B50]"
                      >
                        Shop All {PRODUCTS.length} Ornaments
                      </Link>
                    </div>
                  </div>
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </header>

      {/* Non-sticky Prominent Search Bar + Visual Category Ribbon */}
      <div className="bg-[#FAF8F2] border-b border-[#D4AF72]/30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-3.5 pb-4 space-y-4">
          {/* Full-width Search Bar */}
          <div ref={searchContainerRef} className="relative">
            <form
              onSubmit={handleSearchSubmit}
              className={`relative transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                searchFocused
                  ? 'scale-[1.006] shadow-[0_12px_28px_-12px_rgba(3,61,46,0.22)]'
                  : 'scale-100'
              }`}
            >
              <Search className="w-4 h-4 text-[#0B6B50] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none transition-transform duration-200" />
              <input
                type="search"
                value={inlineSearch}
                onFocus={() => setSearchFocused(true)}
                onChange={(e) => {
                  setInlineSearch(e.target.value);
                  setSearchFocused(true);
                }}
                placeholder="Search Gold Bangles, Traditional Rings, Earrings, Necklaces, Chains, Anklets..."
                aria-label="Search ornaments and jewellery collections"
                className="w-full h-11 pl-11 pr-24 bg-[#FFFFFF] border border-[#D4AF72]/45 text-xs sm:text-sm text-[#242424] placeholder:text-[#242424]/55 focus:bg-[#FFFFFF] focus:border-[#064E3B] focus:outline-none transition-all duration-300"
              />
              {inlineSearch ? (
                <button
                  type="button"
                  onClick={() => setInlineSearch('')}
                  aria-label="Clear search"
                  className="absolute right-20 top-1/2 -translate-y-1/2 p-1 text-[#242424]/60 hover:text-[#064E3B]"
                >
                  <X className="w-4 h-4" />
                </button>
              ) : null}
              <button
                type="submit"
                className="absolute right-1.5 top-1.5 bottom-1.5 px-4 bg-[#064E3B] text-[#FFFFFF] text-[11px] font-medium tracking-wide hover:bg-[#0B6B50] transition-colors"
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
                  className="absolute left-0 right-0 top-12 z-30 bg-[#FFFFFF] border border-[#D4AF72]/40 shadow-xl p-5 grid grid-cols-1 md:grid-cols-2 gap-6"
                >
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <p className="text-[11px] font-medium uppercase tracking-wider text-[#0B6B50]">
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
                          <div className="w-11 h-11 shrink-0 border border-[#D4AF72]/30 overflow-hidden bg-[#FAF8F2]">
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
                  <p className="text-[11px] font-medium uppercase tracking-wider text-[#0B6B50]">
                    Collections &amp; Categories
                  </p>
                  {inlineResults.categories.length === 0 ? (
                    <div className="flex flex-wrap gap-2 pt-1">
                      {['Bangles', 'Rings', 'Earrings', 'Necklaces', 'Chains', 'Bracelets'].map((cat) => (
                        <Link
                          key={cat}
                          to={`/shop?category=${encodeURIComponent(cat)}`}
                          onClick={() => setSearchFocused(false)}
                          className="px-3 py-1.5 bg-[#FAF8F2] border border-[#D4AF72]/35 text-xs text-[#242424] hover:border-[#064E3B] hover:text-[#064E3B]"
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
                          className="flex items-center justify-between p-2.5 bg-[#FAF8F2] border border-[#D4AF72]/35 hover:border-[#064E3B] transition-colors"
                        >
                          <span className="font-serif text-base text-[#242424]">{cat}</span>
                          <span className="text-xs text-[#0B6B50] font-medium">Browse Collection</span>
                        </Link>
                      ))}
                    </div>
                  )}
                </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Horizontal Scrollable Visual Category Ribbon */}
          <div className="flex items-center xl:justify-center gap-3.5 sm:gap-5 overflow-x-auto pb-1 no-scrollbar">
            {CATEGORY_RIBBON.map((item) => (
              <Link
                key={item.label}
                to={item.to}
                className="group flex flex-col items-center gap-1.5 shrink-0 min-w-[66px]"
              >
                <div className="w-14 h-14 sm:w-[66px] sm:h-[66px] rounded-xl p-0.5 border border-[#D4AF72]/60 bg-[#FFFFFF] shadow-[0_6px_16px_-8px_rgba(3,61,46,0.16)] overflow-hidden transition-all duration-300 group-hover:border-[#064E3B] group-hover:-translate-y-0.5">
                  <div className="w-full h-full rounded-[10px] overflow-hidden bg-[#FAF8F2]">
                    <ProductMedia
                      image={item.image}
                      name={item.label}
                      imageFocus="object-center"
                      className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-110"
                    />
                  </div>
                </div>
                <span className="text-[11px] font-medium text-[#242424]/75 group-hover:text-[#064E3B] whitespace-nowrap">
                  {item.label}
                </span>
              </Link>
            ))}
          </div>
        </div>
      </div>

      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{opacity: 0}}
            animate={{opacity: 1}}
            exit={{opacity: 0}}
            transition={{duration: 0.2}}
            className="fixed inset-0 z-50 lg:hidden bg-[#033D2E]/45 backdrop-blur-xs"
            onClick={() => setMobileOpen(false)}
          >
            <motion.aside
              initial={{x: '100%'}}
              animate={{x: 0}}
              exit={{x: '100%'}}
              transition={{duration: 0.25, ease: [0.16, 1, 0.3, 1]}}
              onClick={(e) => e.stopPropagation()}
              className="absolute right-0 top-0 bottom-0 w-80 max-w-[85vw] bg-[#FFFFFF] border-l border-[#D4AF72]/35 flex flex-col justify-between p-6 overflow-y-auto"
            >
              <div>
                <div className="flex items-center justify-between pb-6 border-b border-[#D4AF72]/25">
                  <span className="font-serif text-2xl font-semibold text-[#064E3B]">
                    {BUSINESS_INFO.brandName}
                  </span>
                  <button
                    type="button"
                    onClick={() => setMobileOpen(false)}
                    aria-label="Close mobile menu"
                    className="w-10 h-10 inline-flex items-center justify-center text-[#242424]"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <nav className="py-6 flex flex-col gap-1">
                  <NavLink
                    to="/"
                    className={({isActive}) =>
                      `py-3 px-2 text-base font-medium border-b border-[#D4AF72]/20 ${
                        isActive ? 'text-[#064E3B] font-semibold' : 'text-[#242424]'
                      }`
                    }
                  >
                    Home
                  </NavLink>
                  {NAV_LINKS.map((item) => (
                    <NavLink
                      key={item.label}
                      to={item.to}
                      end={item.to === '/shop'}
                      className={({isActive}) =>
                        `py-3 px-2 text-base font-medium border-b border-[#D4AF72]/20 ${
                          isActive ? 'text-[#064E3B] font-semibold' : 'text-[#242424]'
                        }`
                      }
                    >
                      {item.label}
                    </NavLink>
                  ))}
                  <NavLink
                    to="/cart"
                    className={({isActive}) =>
                      `py-3 px-2 text-base font-medium border-b border-[#D4AF72]/20 flex items-center justify-between ${
                        isActive ? 'text-[#064E3B] font-semibold' : 'text-[#242424]'
                      }`
                    }
                  >
                    <span>Shopping Bag</span>
                    <span className="text-sm tabular-nums text-[#242424]/70">
                      {cartCount}
                    </span>
                  </NavLink>
                </nav>

                <div className="pt-2 space-y-3">
                  <Link
                    to="/shop?category=Bridal%20Collection"
                    className="w-full inline-flex items-center justify-center py-3 px-4 bg-[#064E3B] hover:bg-[#0B6B50] text-[#FFFFFF] text-sm font-medium transition-colors"
                  >
                    Explore Bridal Ornaments
                  </Link>
                  <button
                    type="button"
                    onClick={() => {
                      setMobileOpen(false);
                      setSearchOpen(true);
                    }}
                    className="w-full inline-flex items-center justify-center gap-2 py-3 px-4 border border-[#064E3B]/35 text-[#064E3B] text-sm font-medium"
                  >
                    <Search className="w-4 h-4" />
                    Search Ornaments &amp; Jewellery
                  </button>
                </div>
              </div>

              <div className="pt-8 border-t border-[#D4AF72]/25 text-xs text-[#242424]/70 space-y-1.5">
                <p className="font-medium text-[#064E3B]">Coimbatore Showroom</p>
                <p>{BUSINESS_INFO.addressLine1}</p>
                <p>{BUSINESS_INFO.cityStatePin}</p>
                <a
                  href={BUSINESS_INFO.phoneHref}
                  className="inline-block pt-1 text-[#064E3B] font-medium underline underline-offset-4"
                >
                  {BUSINESS_INFO.phoneDisplay}
                </a>
              </div>
            </motion.aside>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
};

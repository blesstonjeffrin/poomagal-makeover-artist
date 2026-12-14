import React, {useEffect, useRef, useState} from 'react';
import {Link, NavLink, useLocation} from 'react-router-dom';
import {ChevronDown, Heart, Menu, Search, ShoppingBag, User, X} from 'lucide-react';
import {AnimatePresence, motion} from 'motion/react';
import {useStore} from '../context/StoreContext';
import {useAuth} from '../hooks/useAuth';
import {ASSETS, BUSINESS_INFO} from '../data/siteData';
import {ImageWithFallback} from './ImageWithFallback';
import {BrandLogo} from './BrandLogo';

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
  const [scrolled, setScrolled] = useState(false);
  const [activeDropdown, setActiveDropdown] = useState<'collections' | 'shop' | null>(
    null
  );
  const [cartAnimKey, setCartAnimKey] = useState(0);

  const {products, cartCount, wishlistIds, setCartOpen, setSearchOpen} = useStore();
  const {user} = useAuth();
  const prevCartCountRef = useRef(cartCount);
  const location = useLocation();

  useEffect(() => {
    let rafId = 0;
    const handleScroll = () => {
      rafId = 0;
      setScrolled(window.scrollY > 28);
    };
    const onScroll = () => {
      if (rafId) return;
      rafId = window.requestAnimationFrame(handleScroll);
    };
    handleScroll();
    window.addEventListener('scroll', onScroll, {passive: true});
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', onScroll);
    };
  }, []);

  useEffect(() => {
    if (cartCount > prevCartCountRef.current) {
      setCartAnimKey((k) => k + 1);
    }
    prevCartCountRef.current = cartCount;
  }, [cartCount]);

  React.useEffect(() => {
    setMobileOpen(false);
    setActiveDropdown(null);
  }, [location.pathname, location.search]);

  return (
    <>
      {showAnnouncement && (
        <div className="bg-[#033D2E] text-[#FAF8F2] text-xs py-2 px-4 border-b border-[#D4AF72]/30">
          <div className="max-w-7xl mx-auto flex items-center justify-between gap-4">
            <span className="hidden sm:inline text-[#D4AF72] whitespace-nowrap shrink-0">
              {BUSINESS_INFO.locationLabel}
            </span>
            <p className="text-center flex-1 truncate tracking-wide">
              {BUSINESS_INFO.tagline} · {BUSINESS_INFO.videoCallLabel}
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
        className={`sticky top-0 z-40 border-b backdrop-blur-md transition-[height,background-color,box-shadow,border-color] duration-300 ease-out ${
          scrolled
            ? 'h-14 bg-[#033D2E]/96 border-[#D4AF72]/45 shadow-[0_12px_30px_-14px_rgba(2,44,34,0.68)]'
            : 'h-16 bg-[#064E3B]/96 border-[#D4AF72]/35'
        }`}
      >
        <div className="max-w-7xl mx-auto h-full px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4 lg:gap-6">
          {/* Zone 1: Brand Wordmark & Logo */}
          <Link
            to="/"
            className={`inline-flex items-center gap-2.5 font-serif font-semibold tracking-[0.04em] text-[#FFFFFF] whitespace-nowrap max-w-[64vw] sm:max-w-none shrink-0 transition-[font-size] duration-300 ${
              scrolled ? 'text-sm sm:text-lg lg:text-xl' : 'text-base sm:text-xl lg:text-[22px]'
            }`}
          >
            <BrandLogo size={scrolled ? 'xs' : 'sm'} />
            <span className="truncate">{BUSINESS_INFO.brandName}</span>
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

            <Link
              to={user ? '/account' : '/login'}
              aria-label={user ? 'My customer account' : 'Customer sign in'}
              title={user ? 'My Account' : 'Sign In'}
              className="hidden sm:inline-flex w-10 h-10 items-center justify-center text-[#FAF8F2] hover:text-[#D4AF72] hover:bg-[#0B6B50]/60 transition-colors shrink-0"
            >
              <User className="w-[18px] h-[18px]" strokeWidth={1.6} />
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
                      <p className="text-xs text-[#0B6B50]">Salem Showroom</p>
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
                        alt="VILVAH BRIDAL JEWELLERY bridal trousseau suite"
                        className="w-full h-full object-cover object-center"
                      />
                    </div>
                    <div className="col-span-7 space-y-2.5">
                      <p className="text-xs text-[#0B6B50]">
                        {BUSINESS_INFO.brandFullHeader}
                      </p>
                      <p className="font-serif text-2xl text-[#242424]">
                        Fine Jewellery &amp; Bridal Edit
                      </p>
                      <p className="text-xs text-[#242424]/75 leading-relaxed">
                        {BUSINESS_INFO.tagline} Video call booking available for remote showroom shopping.
                      </p>
                      <Link
                        to="/shop"
                        className="inline-block text-xs font-medium text-[#064E3B] underline underline-offset-4 pt-1 hover:text-[#0B6B50]"
                      >
                        Shop All {products.length} Ornaments
                      </Link>
                    </div>
                  </div>
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </header>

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
                  <Link
                    to="/"
                    onClick={() => setMobileOpen(false)}
                    className="inline-flex items-center gap-2.5 min-w-0"
                  >
                    <BrandLogo size="md" />
                    <span className="font-serif text-xl font-semibold text-[#064E3B] truncate">
                      {BUSINESS_INFO.brandName}
                    </span>
                  </Link>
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
                  <NavLink
                    to={user ? '/account' : '/login'}
                    className={({isActive}) =>
                      `py-3 px-2 text-base font-medium border-b border-[#D4AF72]/20 ${
                        isActive ? 'text-[#064E3B] font-semibold' : 'text-[#242424]'
                      }`
                    }
                  >
                    {user ? 'My Account' : 'Customer Sign In'}
                  </NavLink>
                  <NavLink
                    to="/track-order"
                    className={({isActive}) =>
                      `py-3 px-2 text-base font-medium border-b border-[#D4AF72]/20 ${
                        isActive ? 'text-[#064E3B] font-semibold' : 'text-[#242424]'
                      }`
                    }
                  >
                    Track Order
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
                <p className="font-medium text-[#064E3B]">{BUSINESS_INFO.brandFullHeader}</p>
                <p>{BUSINESS_INFO.locationLabel}</p>
                <p>{BUSINESS_INFO.videoCallLabel}</p>
                <a
                  href={BUSINESS_INFO.phoneHref}
                  className="inline-block pt-1 text-[#064E3B] font-medium underline underline-offset-4 tabular-nums"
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

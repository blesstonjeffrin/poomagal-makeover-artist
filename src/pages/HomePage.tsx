import React, {useEffect, useRef, useState} from 'react';
import {Link} from 'react-router-dom';
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Heart,
  MapPin,
  MessageCircle,
  Phone,
  Plus,
  Quote,
  ShoppingBag,
  Sparkles,
  Video,
} from 'lucide-react';
import {AnimatePresence, motion} from 'motion/react';
import {
  ASSETS,
  BUSINESS_INFO,
  GALLERY_ITEMS,
  SIGNATURE_COLLECTIONS,
  TESTIMONIALS,
} from '../data/siteData';
import {formatINR, usePageMeta} from '../hooks/usePageMeta';
import {usePrefersReducedMotion} from '../hooks/useScrollReveal';
import {useStore} from '../context/StoreContext';
import {ImageWithFallback} from '../components/ImageWithFallback';
import {ProductMedia} from '../components/ProductMedia';
import {ProductCard} from '../components/ProductCard';
import {AddToCartButton} from '../components/AddToCartButton';
import {Reveal} from '../components/Reveal';
import {SearchCategorySection} from '../components/SearchCategorySection';

const HERO_SLIDES = [
  {
    id: 'slide-1',
    kicker: 'VILVAH BRIDAL JEWELLERY – SALEM',
    headlineLine1: 'The Biggest Bridal',
    headlineItalic: 'Imitation Jewellery Showroom.',
    description:
      'The Biggest Bridal Imitation Jewellery Showroom in Salem, Tamil Nadu. Discover handcrafted bridal jewellery suites, temple necklaces, gold bangles, rings, earrings, and traditional collections.',
    image: ASSETS.jewelleryTrousseauSuite,
    imageAlt:
      'Complete Muhurtham bridal jewellery trousseau suite with temple gold choker, haram, jhumkas, and maangtikka',
    ctaText: 'Shop Now',
    ctaTo: '/shop',
    secondaryText: 'Explore Collections',
    secondaryTo: '/shop?category=Bridal%20Collection',
    spotlightCard: {
      eyebrow: 'Featured Trousseau',
      title: 'Complete Muhurtham Jewellery Suite',
      price: '₹14,900',
      image: ASSETS.jewelleryTrousseauSuite,
      to: '/shop/complete-muhurtham-bridal-jewellery-trousseau',
    },
  },
  {
    id: 'slide-2',
    kicker: 'VILVAH BRIDAL JEWELLERY – SALEM · SALEM, TAMIL NADU',
    headlineLine1: 'Jadau Kundan &',
    headlineItalic: 'Traditional Bridal Collections.',
    description:
      'The Biggest Bridal Imitation Jewellery Showroom in Salem, Tamil Nadu. Explore heirloom bridal harams, chandbalis, temple chokers, and reception-ready Polki jewellery.',
    image: ASSETS.jewelleryKundanNecklace,
    imageAlt:
      'Traditional long Jadau Kundan haram and dome jhumka earrings displayed on champagne silk',
    ctaText: 'Shop Now',
    ctaTo: '/shop?category=Necklaces',
    secondaryText: 'Explore Collections',
    secondaryTo: '/shop?category=Traditional%20Collection',
    spotlightCard: {
      eyebrow: 'Heritage Signature',
      title: 'Traditional Long Jadau Kundan Haram',
      price: '₹4,900',
      image: ASSETS.jewelleryKundanNecklace,
      to: '/shop/traditional-long-jadau-kundan-haram',
    },
  },
  {
    id: 'slide-3',
    kicker: 'VILVAH BRIDAL JEWELLERY | SALEM · VIDEO CALL BOOKING AVAILABLE',
    headlineLine1: 'Sculpted Gold,',
    headlineItalic: 'Everyday to Bridal.',
    description:
      'Explore 22K temple Nakshi bangles, traditional Vanki kemp rings, pearl chains, and uncut Polki bracelets from our Salem showroom—or shop live via Video Call.',
    image: ASSETS.jewelleryTempleGoldBangles,
    imageAlt:
      'Stack of 22K temple gold Nakshi carved bangles with ruby and emerald kemp accents',
    ctaText: 'Shop Now',
    ctaTo: '/shop?category=Bangles',
    secondaryText: 'Explore Collections',
    secondaryTo: '/shop?category=Latest%20Arrivals',
    spotlightCard: {
      eyebrow: 'New Arrival',
      title: '22K Temple Gold Nakshi Bangles',
      price: '₹3,650',
      image: ASSETS.jewelleryTempleGoldBangles,
      to: '/shop/temple-gold-nakshi-carved-bangles-set',
    },
  },
];

const SHOP_BY_TYPE: {
  label: string;
  to: string;
  image: string;
}[] = [
  {label: 'Bangles', to: '/shop?category=Bangles', image: ASSETS.jewelleryTempleGoldBangles},
  {label: 'Rings', to: '/shop?category=Rings', image: ASSETS.jewelleryTraditionalRings},
  {label: 'Earrings', to: '/shop?category=Earrings', image: ASSETS.jewelleryTempleJhumkas},
  {label: 'Necklaces', to: '/shop?category=Necklaces', image: ASSETS.jewelleryKundanNecklace},
  {label: 'Chains', to: '/shop?category=Chains', image: ASSETS.jewelleryRoyalPendant},
  {label: 'Bracelets', to: '/shop?category=Bracelets', image: ASSETS.jewelleryGoldBracelets},
];

const EARRING_SUBCATEGORIES: {
  label: string;
  subtitle: string;
  image: string;
  to: string;
}[] = [
  {
    label: 'Jadau Studs',
    subtitle: 'Pearl-Halo Florals',
    image: ASSETS.jewelleryKundanStuds,
    to: '/shop?category=Earrings&craft=Studs',
  },
  {
    label: 'Victorian Drops',
    subtitle: 'Rose-Quartz & Polki',
    image: ASSETS.jewelleryVictorianDrops,
    to: '/shop?category=Earrings&craft=Victorian%20Polki',
  },
  {
    label: 'Chandbali',
    subtitle: 'Emerald & Ruby Crescents',
    image: ASSETS.jewelleryChandbali,
    to: '/shop?category=Earrings&craft=Chandbali',
  },
  {
    label: 'Temple Jhumkas',
    subtitle: 'Antique Bell Drops',
    image: ASSETS.jewelleryTempleJhumkas,
    to: '/shop?category=Earrings&craft=Jhumkas',
  },
];

const NECKLACE_SHOWCASE: {
  title: string;
  subtitle: string;
  image: string;
  to: string;
}[] = [
  {
    title: 'Jadau Kundan Harams',
    subtitle: 'Heirloom Ruby & Pearl',
    image: ASSETS.jewelleryKundanNecklace,
    to: '/shop?category=Necklaces&craft=Jadau%20Kundan',
  },
  {
    title: 'Victorian Polki Sets',
    subtitle: 'Emerald & Uncut Stones',
    image: ASSETS.jewelleryVictorianPolki,
    to: '/shop?category=Necklaces&craft=Victorian%20Polki',
  },
  {
    title: 'Layered Beads Malas',
    subtitle: 'Ruby & Emerald Hydro Strands',
    image: ASSETS.jewelleryBeadsMala,
    to: '/shop?category=Necklaces&q=Mala',
  },
  {
    title: 'Mugappu & Pearl Chains',
    subtitle: 'South Indian Classic Chains',
    image: ASSETS.jewelleryRoyalPendant,
    to: '/shop?category=Chains',
  },
];

const STATEMENT_BANNERS = [
  {
    id: 'stmt-1',
    eyebrow: 'Signature Craftsmanship',
    title: 'Statement Chandbali',
    subtitle: 'Crafted to shine. Born to stand out.',
    cta: 'Shop Chandbali',
    to: '/shop?category=Earrings&craft=Chandbali',
    image: ASSETS.jewelleryChandbali,
    accentImage: ASSETS.jewelleryTempleJhumkas,
  },
  {
    id: 'stmt-2',
    eyebrow: 'Muhurtham Heirlooms',
    title: 'Heritage Long Harams',
    subtitle: 'Tailored for Kanjivaram silks and grand weddings.',
    cta: 'Shop Necklaces',
    to: '/shop?category=Necklaces',
    image: ASSETS.jewelleryKundanNecklace,
    accentImage: ASSETS.jewelleryBeadsMala,
  },
  {
    id: 'stmt-3',
    eyebrow: 'Wrist & Hand Adornments',
    title: 'Gold Bangles & Traditional Rings',
    subtitle: 'Carved temple Nakshi kadas, Vanki rings, and heirloom anklets.',
    cta: 'Shop Bangles & Rings',
    to: '/shop?category=Bangles',
    image: ASSETS.jewelleryTempleGoldBangles,
    accentImage: ASSETS.jewelleryTraditionalRings,
  },
];

const COMPLETE_LOOK_EDITS = [
  {
    id: 'look-muhurtham',
    tabLabel: '01. Muhurtham Temple Edit',
    lookTitle: 'Kanjivaram Ivory Muhurtham Suite',
    lookSubtitle:
      'Pair our hand-carved temple kemp choker with bell dome jhumkas and 22K Nakshi bangles for a cohesive South Indian bridal stack.',
    portrait: ASSETS.jewelleryTrousseauSuite,
    collectionLabel: 'Bridal Collection',
    collectionTo: '/shop?category=Bridal%20Collection',
    productIds: ['jwl-9', 'jwl-7', 'jwl-20'],
  },
  {
    id: 'look-reception',
    tabLabel: '02. Reception Polki Edit',
    lookTitle: 'Victorian Emerald Reception Edit',
    lookSubtitle:
      'Coordinate an uncut Polki emerald heritage necklace with rose-quartz hanging earrings and a bezel-set Polki gold link bracelet.',
    portrait: ASSETS.jewelleryVictorianPolki,
    collectionLabel: 'Necklaces & Bracelets',
    collectionTo: '/shop?category=Necklaces',
    productIds: ['jwl-3', 'jwl-5', 'jwl-30'],
  },
  {
    id: 'look-traditional',
    tabLabel: '03. Traditional Heritage Edit',
    lookTitle: 'Temple Gold, Rings & Anklets',
    lookSubtitle:
      'Celebrate timeless rituals with crescent chandbalis, a classic Vanki kemp ring, and pearl-lined ghungroo bridal anklets.',
    portrait: ASSETS.jewelleryBridalHandpiece,
    collectionLabel: 'Traditional Collection',
    collectionTo: '/shop?category=Traditional%20Collection',
    productIds: ['jwl-6', 'jwl-25', 'jwl-33'],
  },
];

const WHY_CHOOSE_PILLARS = [
  {
    title: '01. Authentic Heritage Craftsmanship',
    detail:
      'Every ornament is finished in warm 22K matte antique gold tone, Jadau Kundan, or uncut Victorian Polki to capture the depth of heirloom solid gold.',
  },
  {
    title: '02. Comfort-Engineered Bridal Weight',
    detail:
      'Cushioned velvet choker backings, openable screw-clasp kadas, and ear-support posts let you wear statement jewellery comfortably all day.',
  },
  {
    title: '03. Coordinated Trousseau Pairing',
    detail:
      'Our neckpieces, bangles, rings, chains, and anklets are tone-matched so bridal and festive sets layer effortlessly together.',
  },
  {
    title: '04. Insured Velvet Keepsake Packaging',
    detail:
      'Orders arrive in cushioned velvet boxes with anti-tarnish care pouches—ready for safe storage, bridal gifting, and travel.',
  },
];

export const HomePage: React.FC = () => {
  usePageMeta(
    'VILVAH BRIDAL JEWELLERY | SALEM — Bridal Imitation Jewellery Showroom',
    'The biggest bridal imitation jewellery showroom in Salem, Tamil Nadu. Shop bridal jewellery, gold bangles, traditional rings, earrings, necklaces & book a video call.'
  );

  const {products, addToCart, toggleWishlist, isWishlisted, showToast} = useStore();
  const [heroIdx, setHeroIdx] = useState(0);
  const [latestPage, setLatestPage] = useState(0);
  const [royalIdx, setRoyalIdx] = useState(0);
  const [stmtIdx, setStmtIdx] = useState(0);
  const [activeLookIdx, setActiveLookIdx] = useState(0);
  const [heartPulseId, setHeartPulseId] = useState<string | null>(null);
  const prefersReduced = usePrefersReducedMotion();
  const heroParallaxRef = useRef<HTMLDivElement>(null);
  const promoSectionRef = useRef<HTMLElement>(null);
  const promoParallaxRef = useRef<HTMLDivElement>(null);

  // Subtle GPU-only parallax for hero & craftsmanship showcase without React re-renders
  useEffect(() => {
    const heroEl = heroParallaxRef.current;
    const promoEl = promoParallaxRef.current;

    if (prefersReduced) {
      if (heroEl) heroEl.style.transform = '';
      if (promoEl) promoEl.style.transform = '';
      return;
    }

    let rafId = 0;

    const updateParallax = () => {
      rafId = 0;
      const scrollY = window.scrollY;
      if (heroParallaxRef.current) {
        const heroOffset = Math.min(48, Math.max(0, scrollY * 0.14));
        heroParallaxRef.current.style.transform = `translate3d(0, ${heroOffset.toFixed(
          1
        )}px, 0) scale(1.06)`;
      }
      if (promoSectionRef.current && promoParallaxRef.current) {
        const rect = promoSectionRef.current.getBoundingClientRect();
        const vh = window.innerHeight || 800;
        if (rect.bottom >= 0 && rect.top <= vh) {
          const progress = (vh * 0.5 - (rect.top + rect.height * 0.5)) / vh;
          const offset = Math.max(-16, Math.min(16, progress * 24));
          promoParallaxRef.current.style.transform = `translate3d(0, ${offset.toFixed(
            1
          )}px, 0) scale(1.04)`;
        }
      }
    };

    const onScroll = () => {
      if (rafId) return;
      rafId = window.requestAnimationFrame(updateParallax);
    };

    updateParallax();
    window.addEventListener('scroll', onScroll, {passive: true});
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', onScroll);
    };
  }, [prefersReduced, heroIdx]);

  // Automatic 10-second hero slider with cleanup; resets timer on any manual slide change
  useEffect(() => {
    const timer = window.setInterval(() => {
      setHeroIdx((i) => (i + 1) % HERO_SLIDES.length);
    }, 10000);
    return () => window.clearInterval(timer);
  }, [heroIdx]);

  const heroSlide = HERO_SLIDES[heroIdx];
  const latestProducts = products.filter(
    (p) => p.isNewArrival || p.featured
  );
  const totalLatestPages = Math.max(1, Math.ceil(latestProducts.length / 4));
  const visibleLatest = latestProducts.slice(latestPage * 4, latestPage * 4 + 4);

  const royalEditItems = products.filter((p) => p.isNewArrival);
  const activeRoyalItem =
    royalEditItems[royalIdx % Math.max(1, royalEditItems.length)] ?? products[0];
  const curatedSideList = royalEditItems.slice(0, 4);

  const activeLook = COMPLETE_LOOK_EDITS[activeLookIdx];
  const activeLookProducts = activeLook.productIds
    .map((id) => products.find((p) => p.id === id))
    .filter((p): p is NonNullable<typeof p> => Boolean(p));
  const activeLookBundleTotal = activeLookProducts.reduce((sum, p) => sum + p.price, 0);

  const wristAndChainHighlights = ['jwl-20', 'jwl-24', 'jwl-27', 'jwl-30']
    .map((id) => products.find((p) => p.id === id))
    .filter((p): p is NonNullable<typeof p> => Boolean(p));

  const previewGallery = GALLERY_ITEMS.slice(0, 4);
  const activeStatement = STATEMENT_BANNERS[stmtIdx];

  const handleAddCompleteLook = async (): Promise<{ok: boolean; message?: string}> => {
    const inStockItems = activeLookProducts.filter((prod) => prod.inStock);
    if (inStockItems.length === 0) {
      const msg = 'No items from this curated set are currently in stock.';
      showToast(msg);
      return {ok: false, message: msg};
    }
    const results = await Promise.all(
      inStockItems.map((prod) => addToCart(prod, prod.variants[0]?.id, 1, false))
    );
    const anyOk = results.some((r) => r.ok);
    if (!anyOk) {
      return {ok: false, message: 'Unable to add curated set to cart.'};
    }
    showToast(`Added ${inStockItems.length} ornaments from ${activeLook.lookTitle} to bag`);
    return {ok: true};
  };

  return (
    <div className="bg-[#064E3B] text-[#FAF8F2]">
      {/* 1. Full-Bleed Architectural Hero Campaign */}
      <section className="relative min-h-[72vh] lg:min-h-[82vh] flex items-end lg:items-center bg-[#033D2E] overflow-hidden">
        <AnimatePresence mode="wait">
          <motion.div
            key={heroSlide.id}
            initial={{opacity: 0.4, scale: 1.03}}
            animate={{opacity: 1, scale: 1}}
            exit={{opacity: 0.4}}
            transition={{duration: 0.65, ease: [0.16, 1, 0.3, 1]}}
            className="absolute inset-0"
          >
            <div ref={heroParallaxRef} className="w-full h-full will-change-transform">
              <img
                src={heroSlide.image}
                alt={heroSlide.imageAlt}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover object-center"
              />
            </div>
            <div className="absolute inset-0 bg-gradient-to-r from-[#242424]/78 via-[#242424]/30 to-transparent" />
            <div className="absolute inset-0 bg-gradient-to-t from-[#242424]/65 via-transparent to-transparent" />
          </motion.div>
        </AnimatePresence>

        <div className="pointer-events-none hidden sm:block absolute inset-4 lg:inset-6 border border-[#D4AF72]/35" />

        <div className="relative z-10 max-w-7xl mx-auto w-full px-6 sm:px-10 lg:px-14 py-14 sm:py-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-end">
            <div key={heroSlide.id} className="lg:col-span-7 space-y-5">
              <p className="text-xs sm:text-sm tracking-[0.2em] uppercase text-[#D4AF72] animate-fade-up-soft">
                {heroSlide.kicker}
              </p>
              <h1
                style={{animationDelay: '90ms'}}
                className="font-serif text-[clamp(2.65rem,5.2vw,4.95rem)] font-medium leading-[1.02] text-[#FFFFFF] animate-fade-up-soft"
              >
                {heroSlide.headlineLine1}{' '}
                <span className="italic font-normal text-[#FAF8F2]">
                  {heroSlide.headlineItalic}
                </span>
              </h1>
              <p
                style={{animationDelay: '170ms'}}
                className="text-sm sm:text-base text-[#FAF8F2]/90 leading-relaxed max-w-xl animate-fade-up-soft"
              >
                {heroSlide.description}
              </p>
              <div
                style={{animationDelay: '240ms'}}
                className="flex flex-wrap items-center gap-3 pt-2 animate-fade-up-soft"
              >
                <Link
                  to={heroSlide.secondaryTo}
                  className="inline-flex items-center justify-center px-6 py-3 bg-[#064E3B] text-[#FFFFFF] border border-[#D4AF72]/65 text-xs font-semibold tracking-wider uppercase hover:bg-[#0B6B50] transition-colors whitespace-nowrap"
                >
                  {heroSlide.secondaryText}
                </Link>
                <Link
                  to={heroSlide.ctaTo}
                  className="inline-flex items-center justify-center px-6 py-3 bg-[#FFFFFF] text-[#064E3B] border border-[#FFFFFF] text-xs font-semibold tracking-wider uppercase hover:bg-[#FAF8F2] transition-colors whitespace-nowrap"
                >
                  {heroSlide.ctaText}
                </Link>
                <a
                  href={BUSINESS_INFO.phoneHref}
                  className="inline-flex items-center gap-2 px-5 py-3 border border-[#D4AF72]/80 bg-[#033D2E]/65 backdrop-blur-xs text-[#FFFFFF] text-xs font-medium tracking-wider uppercase hover:bg-[#064E3B] transition-colors whitespace-nowrap"
                >
                  <Video className="w-3.5 h-3.5 text-[#D4AF72]" />
                  Book a Video Call
                </a>
              </div>
            </div>

            {/* Desktop Editorial Floating Look Inset */}
            <div
              key={`${heroSlide.id}-spotlight`}
              style={{animationDelay: '260ms'}}
              className="hidden lg:flex lg:col-span-5 justify-end animate-fade-up-soft"
            >
              <Link
                to={heroSlide.spotlightCard.to}
                className="group w-80 bg-[#FFFFFF]/95 backdrop-blur-md border border-[#D4AF72]/60 p-3.5 flex items-center gap-4 shadow-2xl hover:-translate-y-1 transition-all duration-300"
              >
                <div className="w-20 h-20 shrink-0 overflow-hidden bg-[#FAF8F2] border border-[#D4AF72]/35">
                  <ImageWithFallback
                    src={heroSlide.spotlightCard.image}
                    alt={heroSlide.spotlightCard.title}
                    className="w-full h-full object-cover object-center transition-transform duration-500 group-hover:scale-105"
                  />
                </div>
                <div className="min-w-0 flex-1 space-y-1">
                  <p className="text-[10px] tracking-[0.16em] uppercase text-[#0B6B50] font-medium">
                    {heroSlide.spotlightCard.eyebrow}
                  </p>
                  <p className="font-serif text-base leading-snug text-[#242424] line-clamp-2">
                    {heroSlide.spotlightCard.title}
                  </p>
                  <div className="flex items-center justify-between pt-0.5 text-xs">
                    <span className="font-semibold tabular-nums text-[#242424]">
                      {heroSlide.spotlightCard.price}
                    </span>
                    <span className="text-[#064E3B] font-medium inline-flex items-center gap-1 group-hover:translate-x-0.5 transition-transform">
                      View <ArrowRight className="w-3 h-3" />
                    </span>
                  </div>
                </div>
              </Link>
            </div>
          </div>

          {/* Carousel Controls */}
          <div className="mt-10 pt-5 border-t border-[#FFFFFF]/15 flex items-center justify-between">
            <div className="flex items-center gap-4">
              <span className="font-serif text-base text-[#FAF8F2] tabular-nums">
                {String(heroIdx + 1).padStart(2, '0')} / {String(HERO_SLIDES.length).padStart(2, '0')}
              </span>
              <div className="flex items-center gap-2">
                {HERO_SLIDES.map((s, idx) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setHeroIdx(idx)}
                    aria-label={`View slide ${idx + 1}`}
                    className={`h-1.5 transition-all ${
                      idx === heroIdx
                        ? 'w-10 bg-[#D4AF72]'
                        : 'w-3 bg-[#FFFFFF]/35 hover:bg-[#FFFFFF]/75'
                    }`}
                  />
                ))}
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  setHeroIdx((i) => (i - 1 + HERO_SLIDES.length) % HERO_SLIDES.length)
                }
                aria-label="Previous hero slide"
                className="w-9 h-9 bg-[#033D2E]/80 border border-[#D4AF72]/50 text-[#FFFFFF] inline-flex items-center justify-center hover:bg-[#064E3B]"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setHeroIdx((i) => (i + 1) % HERO_SLIDES.length)}
                aria-label="Next hero slide"
                className="w-9 h-9 bg-[#033D2E]/80 border border-[#D4AF72]/50 text-[#FFFFFF] inline-flex items-center justify-center hover:bg-[#064E3B]"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Emerald Green Search & Jewellery Category Section (Directly Below Hero) */}
      <SearchCategorySection />

      {/* House Manifesto Ribbon */}
      <div className="bg-[#033D2E] text-[#FAF8F2] border-b border-[#D4AF72]/35 py-3 px-4">
        <Reveal>
          <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-center gap-x-8 gap-y-1.5 text-[11px] tracking-[0.14em] uppercase">
            <span>{BUSINESS_INFO.brandFullHeader}</span>
            <span className="text-[#D4AF72]" aria-hidden="true">✦</span>
            <span>Bridal Imitation Jewellery Showroom</span>
            <span className="text-[#D4AF72]" aria-hidden="true">✦</span>
            <span>Video Call Booking Available</span>
            <span className="text-[#D4AF72]" aria-hidden="true">✦</span>
            <span>Salem, Tamil Nadu, India</span>
          </div>
        </Reveal>
      </div>

      {/* 2. Split "LATEST Designs" Showcase + Interactive 4-Card Carousel */}
      <section className="py-14 lg:py-20 bg-[#064E3B] text-[#FAF8F2] border-b border-[#D4AF72]/25">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            {/* Left Editorial Poster Card with Crisp Stationery Inset */}
            <Reveal className="lg:col-span-4 relative min-h-[340px] overflow-hidden border border-[#D4AF72]/55 bg-[#FFFFFF] flex flex-col justify-end p-5">
              <img
                src={ASSETS.jewelleryBridalChoker}
                alt="Latest Bridal Ornaments and Temple Choker Collection"
                referrerPolicy="no-referrer"
                className="absolute inset-0 w-full h-full object-cover object-center"
              />
              <div className="relative z-10 bg-[#FFFFFF]/95 backdrop-blur-xs border border-[#D4AF72]/55 p-5 space-y-2 luxury-shadow">
                <p className="text-[11px] italic font-serif text-[#0B6B50]">
                  Timeless ornament silhouettes crafted for silk
                </p>
                <h2 className="font-serif text-3xl font-medium tracking-wide text-[#242424]">
                  LATEST <span className="italic font-normal text-[#064E3B]">Designs</span>
                </h2>
                <Link
                  to="/shop?category=Latest%20Arrivals"
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-[#064E3B] hover:text-[#0B6B50] underline underline-offset-4 pt-1"
                >
                  Browse All Latest Arrivals <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </Reveal>

            {/* Right 4-Card Interactive Carousel */}
            <div className="lg:col-span-8 flex flex-col justify-between gap-5 text-[#242424]">
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3.5 sm:gap-4">
                {visibleLatest.map((item, idx) => {
                  const wishlisted = isWishlisted(item.id);
                  return (
                    <Reveal key={idx} delayMs={idx * 65} className="h-full">
                      <article
                        className="group h-full rounded-xl bg-[#FFFFFF] border border-[#D4AF72]/35 flex flex-col overflow-hidden hover:border-[#D4AF72] hover:-translate-y-1 hover:shadow-[0_16px_36px_-16px_rgba(3,61,46,0.22)] transition-all duration-[350ms] ease-[cubic-bezier(0.22,1,0.36,1)]"
                      >
                        <div className="relative w-full aspect-square max-h-[170px] sm:max-h-[195px] bg-[#FAF8F2] border-b border-[#D4AF72]/20 p-3 flex items-center justify-center overflow-hidden shrink-0">
                          <Link
                            to={`/shop/${item.slug}`}
                            className="w-full h-full flex items-center justify-center overflow-hidden"
                          >
                            <ProductMedia
                              image={item.image}
                              name={item.name}
                              imageFocus="object-center"
                              className="w-full h-full max-h-full object-contain transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.05]"
                            />
                          </Link>
                          {item.discountLabel && (
                            <span className="absolute top-2 left-2 px-2 py-0.5 rounded-full bg-[#FFFFFF]/95 border border-[#D4AF72]/50 text-[9px] font-semibold text-[#064E3B]">
                              {item.discountLabel}
                            </span>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              if (!wishlisted) {
                                setHeartPulseId(item.id);
                                window.setTimeout(() => setHeartPulseId(null), 360);
                              }
                              toggleWishlist(item.id, item.name);
                            }}
                            aria-label={`Save ${item.name} to wishlist`}
                            className={`absolute top-2 right-2 w-7 h-7 rounded-full inline-flex items-center justify-center bg-[#FFFFFF]/95 border transition-colors duration-200 ${
                              wishlisted
                                ? 'text-[#0B6B50] border-[#0B6B50]/45'
                                : 'text-[#242424] border-[#D4AF72]/35 hover:text-[#064E3B]'
                            }`}
                          >
                            <Heart
                              className={`w-3.5 h-3.5 transition-transform duration-200 ${
                                heartPulseId === item.id ? 'animate-heart-pop' : ''
                              }`}
                              fill={wishlisted ? 'currentColor' : 'none'}
                            />
                          </button>
                        </div>
                        <div className="p-3 sm:p-3.5 space-y-2 flex-1 flex flex-col justify-between">
                          <div className="space-y-1">
                            <span
                              className={`inline-block text-[10px] font-medium px-1.5 py-0.5 rounded-sm ${
                                item.inStock
                                  ? 'bg-[#ECFDF5] text-[#065F46]'
                                  : 'bg-[#FEF2F2] text-[#991B1B]'
                              }`}
                            >
                              {item.inStock ? 'In Stock' : 'Out of Stock'}
                            </span>
                            <Link
                              to={`/shop/${item.slug}`}
                              className="font-serif text-[15px] leading-snug text-[#242424] hover:text-[#064E3B] line-clamp-2 min-h-[2.3rem] block"
                            >
                              {item.name}
                            </Link>
                            <div className="flex items-baseline gap-2">
                              <p className="text-xs font-semibold tabular-nums text-[#064E3B]">
                                {formatINR(item.price)}
                              </p>
                              {item.originalPrice && item.originalPrice > item.price && (
                                <p className="text-[11px] text-[#242424]/55 line-through tabular-nums">
                                  {formatINR(item.originalPrice)}
                                </p>
                              )}
                            </div>
                          </div>
                          <AddToCartButton
                            disabled={!item.inStock}
                            onAdd={() => addToCart(item, item.variants[0]?.id, 1, false)}
                            outOfStockLabel="Out of Stock"
                            className="w-full py-2 rounded-lg bg-[#064E3B] text-[#FFFFFF] text-[11px] font-medium hover:bg-[#0B6B50] transition-colors disabled:opacity-85"
                          >
                            + Add to Cart
                          </AddToCartButton>
                        </div>
                      </article>
                    </Reveal>
                  );
                })}
              </div>

              <div className="flex items-center justify-between pt-1">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      setLatestPage((p) => (p - 1 + totalLatestPages) % totalLatestPages)
                    }
                    aria-label="Previous latest designs"
                    className="w-9 h-9 rounded-full border border-[#D4AF72]/60 bg-[#033D2E] inline-flex items-center justify-center text-[#FFFFFF] hover:bg-[#0B6B50]"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setLatestPage((p) => (p + 1) % totalLatestPages)}
                    aria-label="Next latest designs"
                    className="w-9 h-9 rounded-full border border-[#D4AF72]/60 bg-[#033D2E] inline-flex items-center justify-center text-[#FFFFFF] hover:bg-[#0B6B50]"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                  <span className="text-xs text-[#FAF8F2]/80 ml-2 tabular-nums">
                    Page {latestPage + 1} of {totalLatestPages}
                  </span>
                </div>

                <Link
                  to="/shop?category=Latest%20Arrivals"
                  className="px-6 py-2.5 bg-[#FFFFFF] text-[#064E3B] text-xs font-semibold tracking-wider uppercase hover:bg-[#FAF8F2] transition-colors"
                >
                  Shop Latest Arrivals
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 3. NEW ARRIVALS · Royal Edit 3-Column Interactive Showcase */}
      <section className="py-16 lg:py-24 bg-[#FAF8F2] text-[#242424] border-b border-[#D4AF72]/25">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
            {/* Left Info & Royal Edit Controls */}
            <Reveal className="lg:col-span-4 space-y-6">
              <div className="space-y-3">
                <p className="text-xs tracking-[0.18em] uppercase text-[#0B6B50] font-medium">
                  Latest Arrivals · {BUSINESS_INFO.brandName}
                </p>
                <h2 className="font-serif text-3xl sm:text-4xl font-medium text-[#242424] leading-tight">
                  Jadau Kundan &amp; Heritage Spotlight
                </h2>
              </div>

              <div className="pt-4 border-t border-[#D4AF72]/30 space-y-3.5">
                <p className="text-xs font-medium tracking-wider text-[#242424]/70 tabular-nums">
                  ROYAL EDIT{' '}
                  <span className="font-serif text-2xl text-[#064E3B] ml-2">
                    {String((royalIdx % royalEditItems.length) + 1).padStart(2, '0')}
                  </span>{' '}
                  / {String(royalEditItems.length).padStart(2, '0')}
                </p>

                <h3 className="font-serif text-2xl text-[#242424]">
                  {activeRoyalItem.name}
                </h3>

                <p className="text-xs text-[#242424]/75 leading-relaxed line-clamp-2">
                  {activeRoyalItem.description}
                </p>

                <div className="flex items-baseline gap-3">
                  <span className="text-lg font-semibold tabular-nums text-[#242424]">
                    {formatINR(activeRoyalItem.price)}
                  </span>
                  {activeRoyalItem.originalPrice &&
                    activeRoyalItem.originalPrice > activeRoyalItem.price && (
                      <span className="text-xs text-[#242424]/55 line-through tabular-nums">
                        {formatINR(activeRoyalItem.originalPrice)}
                      </span>
                    )}
                  {activeRoyalItem.discountLabel && (
                    <span className="bg-[#0B6B50] text-[#FFFFFF] px-2.5 py-0.5 text-[10px] font-medium">
                      {activeRoyalItem.discountLabel}
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() =>
                      setRoyalIdx(
                        (i) => (i - 1 + royalEditItems.length) % royalEditItems.length
                      )
                    }
                    aria-label="Previous Royal Edit piece"
                    className="w-10 h-10 rounded-full border border-[#D4AF72]/45 bg-[#FFFFFF] inline-flex items-center justify-center text-[#242424] hover:border-[#064E3B] hover:text-[#064E3B]"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setRoyalIdx((i) => (i + 1) % royalEditItems.length)
                    }
                    aria-label="Next Royal Edit piece"
                    className="w-10 h-10 rounded-full border border-[#D4AF72]/45 bg-[#FFFFFF] inline-flex items-center justify-center text-[#242424] hover:border-[#064E3B] hover:text-[#064E3B]"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                  <Link
                    to={`/shop/${activeRoyalItem.slug}`}
                    className="px-5 py-2.5 bg-[#064E3B] text-[#FFFFFF] text-xs font-medium tracking-wide hover:bg-[#0B6B50] transition-colors"
                  >
                    Explore Piece
                  </Link>
                </div>
              </div>
            </Reveal>

            {/* Center Animated Double-Framed Spotlight */}
            <Reveal delayMs={80} className="lg:col-span-4">
              <Link
                to={`/shop/${activeRoyalItem.slug}`}
                className="block p-3 bg-[#FFFFFF] border border-[#D4AF72]/55 luxury-shadow group"
              >
                <div className="aspect-square max-h-[340px] mx-auto overflow-hidden border border-[#D4AF72]/30 relative bg-[#FAF8F2] p-4 flex items-center justify-center">
                  <AnimatePresence mode="wait">
                    <motion.div
                      key={activeRoyalItem.id}
                      initial={{opacity: 0.3, scale: 0.98}}
                      animate={{opacity: 1, scale: 1}}
                      exit={{opacity: 0.3}}
                      transition={{duration: 0.35}}
                      className="w-full h-full flex items-center justify-center"
                    >
                      <ProductMedia
                        image={activeRoyalItem.image}
                        name={activeRoyalItem.name}
                        imageFocus="object-center"
                        className="w-full h-full max-h-full object-contain transition-transform duration-500 group-hover:scale-[1.04]"
                      />
                    </motion.div>
                  </AnimatePresence>
                </div>
              </Link>
            </Reveal>

            {/* Right Curated Edit Quick-Add Stack */}
            <div className="lg:col-span-4 space-y-3">
              <Reveal className="flex items-center justify-between text-xs pb-2 border-b border-[#D4AF72]/30">
                <span className="font-medium tracking-wider uppercase text-[#0B6B50]">
                  Curated Edit
                </span>
                <span className="text-[#242424]/70">Tap piece to preview or add</span>
              </Reveal>

              <div className="space-y-3">
                {curatedSideList.map((item, idx) => {
                  const listIndex = royalEditItems.findIndex((r) => r.id === item.id);
                  const isFocused = item.id === activeRoyalItem.id;
                  return (
                    <Reveal key={item.id} delayMs={idx * 55}>
                      <div
                        className={`p-3 flex items-center gap-3.5 border transition-colors ${
                          isFocused
                            ? 'bg-[#FFFFFF] border-[#064E3B] shadow-sm'
                            : 'bg-[#FFFFFF]/85 border-[#D4AF72]/30 hover:border-[#D4AF72]'
                        }`}
                      >
                      <button
                        type="button"
                        onClick={() => listIndex >= 0 && setRoyalIdx(listIndex)}
                        aria-label={`Preview ${item.name}`}
                        className="w-16 h-16 shrink-0 rounded-lg bg-[#FAF8F2] border border-[#D4AF72]/30 p-1.5 flex items-center justify-center overflow-hidden"
                      >
                        <ProductMedia
                          image={item.image}
                          name={item.name}
                          className="w-full h-full object-contain"
                        />
                      </button>
                      <div className="flex-1 min-w-0 space-y-1">
                        <Link
                          to={`/shop/${item.slug}`}
                          className="font-serif text-base text-[#242424] hover:text-[#064E3B] block truncate"
                        >
                          {item.name}
                        </Link>
                        <div className="flex items-baseline gap-2 text-xs tabular-nums">
                          <span className="font-semibold text-[#242424]">
                            {formatINR(item.price)}
                          </span>
                          {item.originalPrice && item.originalPrice > item.price && (
                            <span className="text-[#242424]/55 line-through text-[11px]">
                              {formatINR(item.originalPrice)}
                            </span>
                          )}
                        </div>
                        <AddToCartButton
                          disabled={!item.inStock}
                          onAdd={() => addToCart(item, item.variants[0]?.id, 1, false)}
                          className="mt-1 w-full py-1.5 px-3 bg-[#064E3B] text-[#FFFFFF] text-[11px] font-medium tracking-wide hover:bg-[#0B6B50] transition-colors inline-flex items-center justify-center gap-1 disabled:opacity-85"
                        >
                          <Plus className="w-3 h-3" /> Add to Cart
                        </AddToCartButton>
                      </div>
                    </div>
                    </Reveal>
                  );
                })}
              </div>

              <div className="pt-2 flex items-center justify-between text-xs">
                <span className="text-[#242424]/70">Insured Jewellery Packaging</span>
                <Link
                  to="/shop"
                  className="font-medium text-[#064E3B] hover:text-[#0B6B50] underline underline-offset-4"
                >
                  View All Ornaments
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 4. SIGNATURE Poomagal Experience: Curate & Shop the Complete Ornament Suite */}
      <section className="py-16 lg:py-24 bg-[#064E3B] text-[#FAF8F2] border-b border-[#D4AF72]/25">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
          <Reveal className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 border-b border-[#D4AF72]/30 pb-6">
            <div className="space-y-2 max-w-2xl">
              <p className="text-xs tracking-[0.18em] uppercase text-[#D4AF72] inline-flex items-center gap-1.5 font-medium">
                <Sparkles className="w-3.5 h-3.5 text-[#D4AF72]" />
                The Complete Trousseau Pairing System
              </p>
              <h2 className="font-serif text-3xl sm:text-4xl font-medium text-[#FFFFFF]">
                Curate &amp; Shop Coordinated Ornaments
              </h2>
            </div>

            <div className="flex flex-wrap gap-2">
              {COMPLETE_LOOK_EDITS.map((look, idx) => {
                const active = idx === activeLookIdx;
                return (
                  <button
                    key={look.id}
                    type="button"
                    onClick={() => setActiveLookIdx(idx)}
                    className={`px-4 py-2.5 text-xs font-medium transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-[#FFFFFF] text-[#064E3B] font-semibold'
                        : 'bg-[#033D2E] border border-[#D4AF72]/40 text-[#FAF8F2] hover:bg-[#0B6B50]'
                    }`}
                  >
                    {look.tabLabel}
                  </button>
                );
              })}
            </div>
          </Reveal>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
            {/* Left Showcase & Collection Link */}
            <Reveal delayMs={60} className="lg:col-span-6 relative">
              <Link
                to={activeLook.collectionTo}
                className="group block aspect-[4/4.3] bg-[#FFFFFF] border border-[#D4AF72]/60 p-3 luxury-shadow hover:border-[#D4AF72] transition-colors"
              >
                <div className="w-full h-full overflow-hidden relative">
                  <AnimatePresence mode="wait">
                    <motion.img
                      key={activeLook.id}
                      src={activeLook.portrait}
                      alt={activeLook.lookTitle}
                      referrerPolicy="no-referrer"
                      initial={{opacity: 0.4, scale: 1.02}}
                      animate={{opacity: 1, scale: 1}}
                      exit={{opacity: 0.4}}
                      transition={{duration: 0.4}}
                      className="w-full h-full object-cover object-center transition-transform duration-700 group-hover:scale-[1.03]"
                    />
                  </AnimatePresence>
                  <div className="absolute inset-x-0 bottom-0 p-6 bg-gradient-to-t from-[#242424]/82 via-[#242424]/30 to-transparent text-[#FFFFFF]">
                    <p className="text-[11px] uppercase tracking-wider text-[#D4AF72]">
                      {activeLook.collectionLabel} · 3-Piece Coordinated Set
                    </p>
                    <h3 className="font-serif text-2xl sm:text-3xl mt-1">
                      {activeLook.lookTitle}
                    </h3>
                    <p className="text-xs text-[#FAF8F2] mt-2 inline-flex items-center gap-1.5 group-hover:translate-x-1 transition-transform">
                      Explore {activeLook.collectionLabel} <ArrowRight className="w-3.5 h-3.5" />
                    </p>
                  </div>
                </div>
              </Link>
            </Reveal>

            {/* Right Coordinated Ornaments Breakdown */}
            <div className="lg:col-span-6 space-y-6">
              <Reveal className="space-y-2">
                <h3 className="font-serif text-2xl text-[#FFFFFF]">
                  {activeLook.lookTitle} &amp; Coordinated Adornments
                </h3>
                <p className="text-sm text-[#FAF8F2]/85 leading-relaxed">
                  {activeLook.lookSubtitle}
                </p>
              </Reveal>

              <div className="space-y-3 text-[#242424]">
                {activeLookProducts.map((prod, idx) => (
                  <Reveal key={prod.id} delayMs={idx * 60}>
                    <div
                      className="p-3.5 bg-[#FFFFFF] border border-[#D4AF72]/40 flex items-center gap-4 hover:border-[#D4AF72] transition-colors"
                    >
                    <Link
                      to={`/shop/${prod.slug}`}
                      className="w-20 h-20 shrink-0 rounded-lg bg-[#FAF8F2] border border-[#D4AF72]/30 p-1.5 flex items-center justify-center overflow-hidden"
                    >
                      <ImageWithFallback
                        src={prod.image}
                        alt={prod.name}
                        className="w-full h-full object-contain object-center"
                      />
                    </Link>
                    <div className="flex-1 min-w-0">
                      <p className="text-[11px] text-[#0B6B50] font-medium">
                        {prod.category} · {prod.craftStyle}
                      </p>
                      <Link
                        to={`/shop/${prod.slug}`}
                        className="font-serif text-lg text-[#242424] hover:text-[#064E3B] block truncate"
                      >
                        {prod.name}
                      </Link>
                      <p className="text-xs font-semibold tabular-nums text-[#242424] mt-0.5">
                        {formatINR(prod.price)}
                      </p>
                    </div>
                    <AddToCartButton
                      disabled={!prod.inStock}
                      onAdd={() => addToCart(prod, prod.variants[0]?.id, 1, false)}
                      className="px-3.5 py-2 bg-[#064E3B] text-[#FFFFFF] text-xs font-medium hover:bg-[#0B6B50] transition-colors shrink-0 disabled:opacity-85"
                    >
                      + Cart
                    </AddToCartButton>
                    </div>
                  </Reveal>
                ))}
              </div>

              <div className="pt-4 border-t border-[#D4AF72]/30 flex flex-col sm:flex-row gap-3">
                <AddToCartButton
                  onAdd={handleAddCompleteLook}
                  slideClassName="bg-[#033D2E]"
                  className="flex-1 py-3.5 px-5 bg-[#FFFFFF] text-[#064E3B] hover:text-[#FFFFFF] text-xs font-semibold tracking-wide transition-colors inline-flex items-center justify-center gap-2 disabled:opacity-90"
                >
                  <ShoppingBag className="w-4 h-4 text-current" />
                  Add Complete 3-Piece Set ({formatINR(activeLookBundleTotal)})
                </AddToCartButton>
                <Link
                  to={activeLook.collectionTo}
                  className="py-3.5 px-6 border border-[#D4AF72]/75 text-[#FFFFFF] text-xs font-medium tracking-wide hover:bg-[#0B6B50] transition-colors inline-flex items-center justify-center gap-2 whitespace-nowrap"
                >
                  Explore Collection
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 5. Visual Discovery Grids: Shop By Type, Earrings, Necklaces & Spotlight */}
      <section className="py-16 lg:py-24 bg-[#FAF8F2] text-[#242424] border-b border-[#D4AF72]/25">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-18">
          {/* Shop By Type */}
          <Reveal className="space-y-8">
            <div className="text-center space-y-1.5">
              <p className="text-xs tracking-[0.18em] uppercase text-[#0B6B50] font-medium">
                Curated Categories
              </p>
              <h2 className="font-serif text-3xl sm:text-4xl font-medium text-[#242424]">
                Shop By Ornament Type
              </h2>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-5">
              {SHOP_BY_TYPE.map((tile, idx) => (
                <Reveal key={tile.label} delayMs={idx * 45}>
                  <Link
                    to={tile.to}
                    className="group block text-center space-y-3"
                  >
                    <div className="aspect-square bg-[#FFFFFF] border border-[#D4AF72]/35 overflow-hidden p-1.5 transition-all duration-300 group-hover:border-[#064E3B] group-hover:-translate-y-1 luxury-shadow">
                      <div className="w-full h-full overflow-hidden">
                        <ImageWithFallback
                          src={tile.image}
                          alt={tile.label}
                          className="w-full h-full object-cover object-center transition-transform duration-500 group-hover:scale-105"
                        />
                      </div>
                    </div>
                    <p className="font-serif text-lg text-[#242424] group-hover:text-[#064E3B]">
                      {tile.label}
                    </p>
                  </Link>
                </Reveal>
              ))}
            </div>
          </Reveal>

          {/* Shop Our Earrings (4 distinct silhouettes) */}
          <div className="space-y-8">
            <Reveal className="flex items-end justify-between border-b border-[#D4AF72]/25 pb-4">
              <div>
                <p className="text-xs tracking-[0.15em] uppercase text-[#0B6B50] font-medium">
                  Signature Silhouettes
                </p>
                <h2 className="font-serif text-3xl text-[#242424]">
                  Shop Our Earrings
                </h2>
              </div>
              <Link
                to="/shop?category=Earrings"
                className="text-xs font-medium text-[#064E3B] hover:text-[#0B6B50] underline underline-offset-4"
              >
                All Earrings
              </Link>
            </Reveal>

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-5">
              {EARRING_SUBCATEGORIES.map((ear, idx) => (
                <Reveal key={ear.label} delayMs={idx * 55}>
                  <Link
                    to={ear.to}
                    className="group block relative aspect-[4/3] border border-[#D4AF72]/35 overflow-hidden bg-[#FFFFFF] hover:border-[#064E3B] transition-colors"
                  >
                    <ImageWithFallback
                      src={ear.image}
                      alt={ear.label}
                      className="w-full h-full object-cover object-center transition-transform duration-700 group-hover:scale-105"
                    />
                    <div className="absolute inset-x-0 bottom-0 p-4 bg-gradient-to-t from-[#242424]/82 via-[#242424]/28 to-transparent text-[#FFFFFF]">
                      <p className="text-[10px] tracking-wider uppercase text-[#D4AF72]">
                        {ear.subtitle}
                      </p>
                      <p className="font-serif text-xl">{ear.label}</p>
                    </div>
                  </Link>
                </Reveal>
              ))}
            </div>
          </div>

          {/* Shop By Necklaces & Chains (4 distinct styles) */}
          <div className="space-y-8">
            <Reveal className="flex items-end justify-between border-b border-[#D4AF72]/25 pb-4">
              <div>
                <p className="text-xs tracking-[0.15em] uppercase text-[#0B6B50] font-medium">
                  Discover Our Collection
                </p>
                <h2 className="font-serif text-3xl text-[#242424]">
                  Shop By Necklaces &amp; Chains
                </h2>
              </div>
              <Link
                to="/shop?category=Necklaces"
                className="text-xs font-medium text-[#064E3B] hover:text-[#0B6B50] underline underline-offset-4"
              >
                All Necklaces
              </Link>
            </Reveal>

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-5">
              {NECKLACE_SHOWCASE.map((neck, idx) => (
                <Reveal key={neck.title} delayMs={idx * 55}>
                  <Link
                    to={neck.to}
                    className="group block relative aspect-[3/4] border border-[#D4AF72]/35 overflow-hidden bg-[#FFFFFF] hover:border-[#064E3B] transition-colors"
                  >
                    <ImageWithFallback
                      src={neck.image}
                      alt={neck.title}
                      className="w-full h-full object-cover object-center transition-transform duration-700 group-hover:scale-105"
                    />
                    <div className="absolute inset-x-0 bottom-0 p-4 bg-gradient-to-t from-[#242424]/82 via-[#242424]/28 to-transparent text-[#FFFFFF]">
                      <p className="text-[11px] text-[#D4AF72]">{neck.subtitle}</p>
                      <p className="font-serif text-xl">{neck.title}</p>
                    </div>
                  </Link>
                </Reveal>
              ))}
            </div>
          </div>

          {/* Dual-Frame Statement Spotlight Carousel */}
          <Reveal>
            <div className="bg-gradient-to-r from-[#FFFFFF] via-[#FFFFFF] to-[#FAF8F2] border border-[#D4AF72]/55 p-6 sm:p-10 grid grid-cols-1 md:grid-cols-12 gap-8 items-center luxury-shadow">
            <div className="md:col-span-5 space-y-4">
              <p className="text-xs tracking-[0.18em] uppercase text-[#0B6B50] font-medium">
                {activeStatement.eyebrow}
              </p>
              <h3 className="font-serif text-3xl sm:text-4xl font-medium text-[#242424]">
                {activeStatement.title}
              </h3>
              <p className="text-base italic font-serif text-[#242424]/75">
                {activeStatement.subtitle}
              </p>
              <div className="pt-2 flex items-center gap-4">
                <Link
                  to={activeStatement.to}
                  className="px-6 py-3 bg-[#064E3B] text-[#FFFFFF] text-xs font-medium tracking-wider uppercase hover:bg-[#0B6B50] transition-colors"
                >
                  {activeStatement.cta}
                </Link>
                <div className="flex items-center gap-2">
                  {STATEMENT_BANNERS.map((b, idx) => (
                    <button
                      key={b.id}
                      type="button"
                      onClick={() => setStmtIdx(idx)}
                      aria-label={`Spotlight slide ${idx + 1}`}
                      className={`h-1.5 transition-all ${
                        idx === stmtIdx ? 'w-7 bg-[#064E3B]' : 'w-2.5 bg-[#D4AF72]/45'
                      }`}
                    />
                  ))}
                </div>
              </div>
            </div>

            <div className="md:col-span-7 grid grid-cols-12 gap-4 items-center">
              <div className="col-span-8 aspect-[4/3] bg-[#FAF8F2] border border-[#D4AF72]/35 overflow-hidden">
                <ImageWithFallback
                  src={activeStatement.image}
                  alt={activeStatement.title}
                  className="w-full h-full object-cover object-center"
                />
              </div>
              <div className="col-span-4 aspect-[3/4] bg-[#FAF8F2] border border-[#D4AF72]/50 overflow-hidden">
                <ImageWithFallback
                  src={activeStatement.accentImage}
                  alt={`${activeStatement.title} featured ornament`}
                  className="w-full h-full object-cover object-center"
                />
              </div>
            </div>
            </div>
          </Reveal>
        </div>
      </section>

      {/* 6. Signature Ornament Collections (Arched 3-Column Showcase) */}
      <section className="py-16 lg:py-24 bg-[#0B6B50] text-[#FAF8F2] border-b border-[#D4AF72]/25">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <Reveal className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-12">
            <div className="space-y-3 max-w-2xl">
              <p className="text-xs tracking-[0.18em] uppercase text-[#D4AF72] font-medium">
                {BUSINESS_INFO.brandFullHeader}
              </p>
              <h2 className="font-serif text-3xl sm:text-4xl lg:text-[44px] font-medium leading-tight text-[#FFFFFF]">
                Curated Ornament Collections for{' '}
                <span className="italic font-normal text-[#FAF8F2]">Every Celebration</span>
              </h2>
            </div>
            <Link
              to="/shop"
              className="inline-flex items-center gap-2 text-sm font-medium text-[#FFFFFF] border-b border-[#D4AF72] pb-1 hover:text-[#D4AF72] transition-colors self-start md:self-auto whitespace-nowrap"
            >
              View All Ornaments
              <ArrowRight className="w-4 h-4" />
            </Link>
          </Reveal>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-7 lg:gap-9">
            {SIGNATURE_COLLECTIONS.map((col, idx) => (
              <Reveal key={col.id} delayMs={idx * 85} className="h-full">
                <article
                  className="group h-full flex flex-col bg-[#FFFFFF] border border-[#D4AF72]/35 transition-all duration-300 hover:-translate-y-1 hover:border-[#D4AF72] hover:shadow-[0_22px_44px_-18px_rgba(3,61,46,0.12)] rounded-t-[180px] overflow-hidden"
                >
                <Link
                  to={col.to}
                  className="block bg-[#FAF8F2] overflow-hidden relative aspect-[4/4.2] m-3 mb-0 rounded-t-[170px]"
                >
                  <ImageWithFallback
                    src={col.image}
                    alt={`${col.title} — VILVAH BRIDAL JEWELLERY`}
                    fallbackTitle={col.title}
                    className={`w-full h-full object-cover transition-transform duration-700 group-hover:scale-[1.04] ${
                      col.imageFocus ?? 'object-center'
                    }`}
                  />
                  <div className="pointer-events-none absolute inset-2 border border-[#FFFFFF]/30 rounded-t-[inherit]" />
                </Link>

                <div className="p-6 flex-1 flex flex-col justify-between gap-5">
                  <div className="space-y-2.5">
                    <p className="text-xs text-[#0B6B50] font-medium">{col.eyebrow}</p>
                    <h3 className="font-serif text-2xl font-medium text-[#242424] leading-snug">
                      <Link to={col.to} className="hover:text-[#064E3B] transition-colors">
                        {`${String(idx + 1).padStart(2, '0')}. ${col.title}`}
                      </Link>
                    </h3>
                    <p className="text-sm text-[#242424]/75 leading-relaxed line-clamp-2">
                      {col.tagline}
                    </p>
                  </div>

                  <div className="pt-4 border-t border-[#D4AF72]/25 space-y-4">
                    <div className="flex items-baseline justify-between">
                      <span className="text-xs text-[#242424]/70">Collection Starting</span>
                      <span className="text-base font-semibold tabular-nums text-[#242424]">
                        {col.startingPriceLabel}
                      </span>
                    </div>
                    <Link
                      to={col.to}
                      className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 px-3 bg-[#064E3B] text-[#FFFFFF] text-xs font-medium hover:bg-[#0B6B50] transition-colors whitespace-nowrap"
                    >
                      Explore {col.title}
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                </div>
                </article>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* 7. Dark Emerald Couture Chapter: Heritage Craftsmanship & Wrist/Chain Edit */}
      <section ref={promoSectionRef} className="py-16 lg:py-24 bg-[#033D2E] text-[#FAF8F2]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
            <Reveal className="lg:col-span-6 space-y-4">
              <p className="text-xs tracking-[0.18em] uppercase text-[#D4AF72]">
                Temple Nakshi &amp; Jadau Craftsmanship
              </p>
              <h2 className="font-serif text-3xl sm:text-4xl font-medium text-[#FFFFFF]">
                Gold-Tone Heirlooms Built for{' '}
                <span className="italic font-normal">Generations</span>
              </h2>
              <p className="text-sm text-[#FAF8F2]/85 leading-relaxed max-w-lg">
                From hand-carved temple Lakshmi kadas and Vanki kemp rings to featherlight mugappu chains and bridal ghungroo payals, every piece balances authentic South Indian artistry with all-day wearing comfort.
              </p>
              <div className="pt-2 flex flex-wrap gap-3">
                <Link
                  to="/shop?category=Traditional%20Collection"
                  className="inline-flex items-center justify-center px-6 py-3 bg-[#FFFFFF] text-[#033D2E] text-xs font-semibold tracking-wider uppercase hover:bg-[#FAF8F2] transition-colors"
                >
                  Explore Traditional Collection
                </Link>
                <Link
                  to="/shop?category=Bangles"
                  className="inline-flex items-center justify-center px-6 py-3 border border-[#D4AF72]/65 text-[#FFFFFF] text-xs font-medium tracking-wider uppercase hover:bg-[#0B6B50]/50 transition-colors"
                >
                  Shop Gold Bangles
                </Link>
              </div>
            </Reveal>
            <Reveal delayMs={90} className="lg:col-span-6">
              <div className="aspect-[4/3] overflow-hidden border border-[#D4AF72]/50 bg-[#FFFFFF] p-2">
                <div ref={promoParallaxRef} className="w-full h-full will-change-transform">
                  <ImageWithFallback
                    src={ASSETS.jewelleryTempleGoldBangles}
                    alt="22K Temple Gold Nakshi carved bangles with ruby and emerald kemp details"
                    className="w-full h-full object-cover object-center"
                  />
                </div>
              </div>
            </Reveal>
          </div>

          <Reveal>
            <div className="space-y-8 pt-10 border-t border-[#D4AF72]/25">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div>
                <p className="text-xs tracking-[0.18em] uppercase text-[#D4AF72]">
                  Bangles, Rings, Chains &amp; Bracelets
                </p>
                <h2 className="font-serif text-3xl sm:text-4xl text-[#FFFFFF] mt-1">
                  Hand, Wrist &amp; Neck Essentials
                </h2>
              </div>
              <Link
                to="/shop"
                className="text-xs font-medium text-[#FFFFFF] border-b border-[#D4AF72] pb-1 hover:text-[#D4AF72] self-start sm:self-auto"
              >
                Shop All Ornaments
              </Link>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3.5 sm:gap-5 text-[#242424]">
              {wristAndChainHighlights.map((product, idx) => (
                <ProductCard key={product.id} product={product} staggerIndex={idx} />
              ))}
            </div>
            </div>
          </Reveal>
        </div>
      </section>

      {/* 8. Why Choose Poomagal + Client Reflections */}
      <section className="py-16 lg:py-24 bg-[#FAF8F2] text-[#242424] border-b border-[#D4AF72]/25">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16">
            <div className="lg:col-span-6 space-y-8">
              <Reveal className="space-y-3">
                <p className="text-xs tracking-[0.18em] uppercase text-[#0B6B50] font-medium">
                  Why Choose {BUSINESS_INFO.brandName}
                </p>
                <h2 className="font-serif text-3xl sm:text-4xl font-medium text-[#242424]">
                  Intentional Craftsmanship in Every Piece
                </h2>
              </Reveal>

              <div className="divide-y divide-[#D4AF72]/25 border-y border-[#D4AF72]/25">
                {WHY_CHOOSE_PILLARS.map((pillar, idx) => (
                  <Reveal key={pillar.title} delayMs={idx * 55} className="py-5 space-y-1.5">
                    <h3 className="font-serif text-xl font-medium text-[#242424]">
                      {pillar.title}
                    </h3>
                    <p className="text-sm text-[#242424]/75 leading-relaxed">
                      {pillar.detail}
                    </p>
                  </Reveal>
                ))}
              </div>
            </div>

            <div className="lg:col-span-6 space-y-6">
              <Reveal className="space-y-3">
                <p className="text-xs tracking-[0.18em] uppercase text-[#0B6B50] font-medium">
                  Loved by Our Patrons
                </p>
                <h2 className="font-serif text-3xl sm:text-4xl font-medium text-[#242424]">
                  Words from Tamil Nadu Celebrations
                </h2>
              </Reveal>

              <div className="space-y-4">
                {TESTIMONIALS.map((t, idx) => (
                  <Reveal key={t.id} delayMs={idx * 75}>
                    <blockquote
                      className="p-6 bg-[#FFFFFF] border border-[#D4AF72]/35 space-y-3"
                    >
                      <Quote className="w-5 h-5 text-[#D4AF72]" strokeWidth={1.5} />
                      <p className="font-serif text-xl leading-relaxed text-[#242424]">
                        “{t.quote}”
                      </p>
                      <footer className="pt-2 flex flex-wrap items-center gap-2 text-xs text-[#242424]/70">
                        <span className="font-medium text-[#064E3B]">
                          {t.clientName}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{t.collectionName}</span>
                        <span aria-hidden="true">·</span>
                        <span>{t.location}</span>
                      </footer>
                    </blockquote>
                  </Reveal>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 9. Lookbook Gallery Strip + Coimbatore Showroom Banner */}
      <section className="py-16 lg:py-24 bg-[#064E3B] text-[#FAF8F2]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-16">
          <div>
            <Reveal className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
              <div>
                <p className="text-xs tracking-[0.18em] uppercase text-[#D4AF72] font-medium">
                  Jewellery Lookbook
                </p>
                <h2 className="font-serif text-3xl sm:text-4xl font-medium text-[#FFFFFF] mt-1">
                  Bridal &amp; Heritage Ornament Highlights
                </h2>
              </div>
              <Link
                to="/gallery"
                className="inline-flex items-center gap-2 text-sm font-medium text-[#FFFFFF] border-b border-[#D4AF72] pb-1 hover:text-[#D4AF72] self-start sm:self-auto"
              >
                Explore Lookbook
                <ArrowRight className="w-4 h-4" />
              </Link>
            </Reveal>

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
              {previewGallery.map((item, idx) => (
                <Reveal key={item.id} delayMs={idx * 65}>
                  <Link
                    to="/gallery"
                    className="group block relative aspect-[3/4] overflow-hidden bg-[#FFFFFF] p-1.5 border border-[#D4AF72]/45 hover:border-[#D4AF72] transition-colors"
                  >
                    <div className="w-full h-full overflow-hidden relative">
                      <ImageWithFallback
                        src={item.image}
                        alt={item.title}
                        className={`w-full h-full object-cover transition-transform duration-700 group-hover:scale-105 ${
                          item.imageFocus ?? 'object-center'
                        }`}
                      />
                      <div className="absolute inset-x-0 bottom-0 p-4 bg-gradient-to-t from-[#242424]/82 via-[#242424]/28 to-transparent text-[#FFFFFF]">
                        <p className="text-[11px] text-[#D4AF72]">{item.category}</p>
                        <p className="font-serif text-lg leading-snug">{item.title}</p>
                      </div>
                    </div>
                  </Link>
                </Reveal>
              ))}
            </div>
          </div>

          {/* Video Call Booking Promotional Banner + Salem Showroom Card */}
          <Reveal>
            <div className="grid grid-cols-1 lg:grid-cols-12 border border-[#D4AF72]/45 bg-[#FFFFFF] text-[#242424] luxury-shadow">
              <div className="lg:col-span-7 p-8 sm:p-12 bg-[#0B6B50] text-[#FFFFFF] flex flex-col justify-between gap-8">
                <div className="space-y-4">
                  <p className="text-xs tracking-[0.18em] uppercase text-[#D4AF72] inline-flex items-center gap-2 font-medium">
                    <Video className="w-4 h-4 text-[#D4AF72]" />
                    {BUSINESS_INFO.videoCallLabel}
                  </p>
                  <h2 className="font-serif text-3xl sm:text-4xl font-medium text-[#FFFFFF] leading-tight">
                    Can&apos;t Visit Our Showroom? Discover Your Favourite Bridal Jewellery Through a Video Call!
                  </h2>
                  <p className="text-sm sm:text-base text-[#FAF8F2]/85 max-w-xl leading-relaxed">
                    Connect live with our bridal imitation jewellery specialists in Salem, Tamil Nadu to view temple chokers, bridal harams, bangles, rings, and earrings up close before ordering.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <a
                    href={BUSINESS_INFO.phoneHref}
                    className="inline-flex items-center justify-center gap-2 px-6 py-3.5 bg-[#FFFFFF] text-[#064E3B] text-xs font-semibold tracking-wider uppercase hover:bg-[#FAF8F2] transition-colors whitespace-nowrap"
                  >
                    <Video className="w-4 h-4 text-[#064E3B]" />
                    Book a Video Call
                  </a>
                  <a
                    href={BUSINESS_INFO.whatsappHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 px-6 py-3.5 border border-[#D4AF72]/75 text-[#FFFFFF] text-xs font-medium hover:bg-[#064E3B] transition-colors whitespace-nowrap"
                  >
                    <MessageCircle className="w-4 h-4 text-[#D4AF72]" />
                    WhatsApp ({BUSINESS_INFO.phoneDisplay})
                  </a>
                </div>
              </div>

              <div className="lg:col-span-5 p-8 sm:p-12 flex flex-col justify-between gap-6 border-t lg:border-t-0 lg:border-l border-[#D4AF72]/30">
                <div className="space-y-4">
                  <p className="text-xs tracking-[0.18em] uppercase text-[#0B6B50] font-medium">
                    Official Showroom Details
                  </p>
                  <h3 className="font-serif text-2xl text-[#242424]">
                    {BUSINESS_INFO.brandFullHeader}
                  </h3>
                  <p className="text-xs text-[#242424]/70 leading-relaxed">
                    {BUSINESS_INFO.tagline}
                  </p>
                  <div className="space-y-3 text-sm text-[#242424]/80 pt-1">
                    <p className="flex items-start gap-3">
                      <MapPin className="w-4 h-4 text-[#D4AF72] shrink-0 mt-1" />
                      <span>{BUSINESS_INFO.locationLabel}</span>
                    </p>
                    <p className="flex items-center gap-3">
                      <Phone className="w-4 h-4 text-[#D4AF72] shrink-0" />
                      <a
                        href={BUSINESS_INFO.phoneHref}
                        className="text-[#064E3B] font-semibold hover:underline underline-offset-4 tabular-nums"
                      >
                        {BUSINESS_INFO.phoneDisplay}
                      </a>
                    </p>
                    <p className="flex items-center gap-3">
                      <Video className="w-4 h-4 text-[#D4AF72] shrink-0" />
                      <span>{BUSINESS_INFO.videoCallLabel}</span>
                    </p>
                  </div>
                </div>

                <div className="pt-4 border-t border-[#D4AF72]/25 flex flex-wrap items-center justify-between gap-3">
                  <a
                    href={BUSINESS_INFO.mapsHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#064E3B] text-[#FFFFFF] text-xs font-medium hover:bg-[#0B6B50] transition-colors"
                  >
                    <MapPin className="w-3.5 h-3.5 text-[#D4AF72]" />
                    Get Directions
                    <ExternalLink className="w-3 h-3" />
                  </a>
                  <a
                    href={BUSINESS_INFO.phoneHref}
                    className="text-xs font-medium text-[#064E3B] underline underline-offset-4 hover:text-[#0B6B50]"
                  >
                    Call Now: {BUSINESS_INFO.phoneDisplay}
                  </a>
                </div>
              </div>
            </div>
          </Reveal>
        </div>
      </section>
    </div>
  );
};

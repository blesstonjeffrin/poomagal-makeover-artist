import React from 'react';
import {Link} from 'react-router-dom';
import {ArrowRight} from 'lucide-react';
import {ASSETS, BUSINESS_INFO} from '../data/siteData';
import {usePageMeta} from '../hooks/usePageMeta';
import {ImageWithFallback} from '../components/ImageWithFallback';

const APPROACH_PILLARS = [
  {
    number: '01.',
    title: 'Heritage Craft & Finish',
    description:
      'Every necklace, bangle, ring, and anklet is crafted with 22K matte temple gold plating, hand-set Jadau Kundan, or uncut Victorian Polki stones for an authentic heirloom glow.',
  },
  {
    number: '02.',
    title: 'Harmonized With Silk & Attire',
    description:
      'Our collections are tone-matched across chokers, long harams, jhumkas, and kadas so every piece pairs effortlessly with Kanjivaram silks and reception ensembles.',
  },
  {
    number: '03.',
    title: 'Comfort & Anti-Tarnish Care',
    description:
      'Cushioned velvet choker linings, screw-lock openable bangles, and hypoallergenic ear-support posts ensure comfort from morning Muhurtham through late evening celebrations.',
  },
];

export const AboutPage: React.FC = () => {
  usePageMeta(
    'About Poomagal Ornaments — Fine Jewellery & Bridal Ornaments, Coimbatore',
    'Discover the heritage craftsmanship, curated bridal jewellery collections, and ornament philosophy at Poomagal Ornaments in Vadakovai, Coimbatore.'
  );

  return (
    <div className="bg-[#064E3B] text-[#FAF8F2] min-h-screen">
      {/* Editorial Intro */}
      <section className="py-12 lg:py-20 border-b border-[#D4AF72]/30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-center">
          <div className="lg:col-span-6 space-y-6">
            <p className="text-xs tracking-wide text-[#D4AF72] font-medium">
              Our Story &amp; Heritage · Vadakovai, Coimbatore
            </p>
            <h1 className="font-serif text-4xl sm:text-5xl lg:text-6xl font-medium leading-[1.06] text-[#FFFFFF]">
              Ornaments Crafted for Cherished Celebrations
            </h1>
            <p className="text-base text-[#FAF8F2]/85 leading-relaxed">
              {BUSINESS_INFO.brandName} is a Coimbatore-based fine ornaments and jewellery house built on a clear promise: bridal and traditional jewellery should carry the poise of heirloom gold while remaining effortless and comfortable to wear.
            </p>
            <p className="text-sm sm:text-base text-[#FAF8F2]/85 leading-relaxed">
              From hand-carved South Indian temple Nakshi bangles and Vanki kemp rings to layered pearl chains, uncut Polki bracelets, and complete Muhurtham bridal suites, every ornament in our collection is curated for timeless grace.
            </p>
            <div className="pt-2 flex flex-wrap gap-4">
              <Link
                to="/shop"
                className="inline-flex items-center gap-2 px-7 py-3.5 bg-[#FFFFFF] text-[#064E3B] text-xs font-semibold tracking-wide hover:bg-[#FAF8F2] transition-colors"
              >
                Explore All Ornaments
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                to="/shop?category=Bridal%20Collection"
                className="inline-flex items-center justify-center px-6 py-3.5 border border-[#D4AF72]/75 text-[#FFFFFF] text-xs font-medium hover:bg-[#0B6B50] transition-colors"
              >
                Bridal Collection
              </Link>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="aspect-[4/3] bg-[#FFFFFF] p-2 border border-[#D4AF72]/50 overflow-hidden">
              <ImageWithFallback
                src={ASSETS.jewelleryTrousseauSuite}
                alt="Poomagal Ornaments bridal temple gold trousseau suite in Vadakovai, Coimbatore"
                className="w-full h-full object-cover"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Craftsmanship Philosophy */}
      <section className="py-16 lg:py-24 bg-[#FAF8F2] text-[#242424] border-b border-[#D4AF72]/25">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
          <div className="max-w-2xl space-y-3">
            <p className="text-xs tracking-wide text-[#0B6B50] font-medium">
              Jewellery Philosophy
            </p>
            <h2 className="font-serif text-3xl sm:text-4xl font-medium text-[#242424]">
              Proportion, Craftsmanship &amp; Cultural Attunement
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {APPROACH_PILLARS.map((item) => (
              <div
                key={item.number}
                className="p-7 bg-[#FFFFFF] border border-[#D4AF72]/35 space-y-3"
              >
                <span className="font-serif text-2xl text-[#D4AF72] block">
                  {item.number}
                </span>
                <h3 className="font-serif text-2xl text-[#242424]">
                  {item.title}
                </h3>
                <p className="text-sm text-[#242424]/75 leading-relaxed">
                  {item.description}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Dual Editorial Photographs */}
      <section className="py-16 lg:py-24 bg-[#064E3B] text-[#FAF8F2]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-5 aspect-[3/4] bg-[#FFFFFF] p-2 border border-[#D4AF72]/50 overflow-hidden">
            <ImageWithFallback
              src={ASSETS.jewelleryKundanNecklace}
              alt="Handcrafted Jadau Kundan haram and dome jhumkas"
              className="w-full h-full object-cover object-center"
            />
          </div>
          <div className="lg:col-span-7 space-y-6 lg:pl-6">
            <div className="aspect-[4/3] bg-[#FFFFFF] p-2 border border-[#D4AF72]/50 overflow-hidden">
              <ImageWithFallback
                src={ASSETS.jewelleryTempleGoldBangles}
                alt="Close-up of 22K antique temple gold Nakshi bangles"
                className="w-full h-full object-cover"
              />
            </div>
            <div className="space-y-3 pt-2">
              <h2 className="font-serif text-3xl text-[#FFFFFF]">
                Designed for Muhurtham Mornings &amp; Festive Evenings
              </h2>
              <p className="text-sm sm:text-base text-[#FAF8F2]/85 leading-relaxed">
                Whether selecting a pair of everyday gold-tone bangles, gifting a traditional mugappu chain, or curating a four-piece bridal trousseau, every ornament is inspected for finish, clasp security, and lasting brilliance.
              </p>
              <Link
                to="/gallery"
                className="inline-flex items-center gap-2 text-sm font-medium text-[#FFFFFF] border-b border-[#D4AF72] pb-1 hover:text-[#D4AF72]"
              >
                View the Jewellery Lookbook
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};

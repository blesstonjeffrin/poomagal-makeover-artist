import React from 'react';
import {Link} from 'react-router-dom';
import {ArrowRight, ExternalLink, MapPin, Phone, Video} from 'lucide-react';
import {ASSETS, BUSINESS_INFO} from '../data/siteData';
import {usePageMeta} from '../hooks/usePageMeta';
import {ImageWithFallback} from '../components/ImageWithFallback';
import {Reveal} from '../components/Reveal';

const APPROACH_PILLARS = [
  {
    number: '01.',
    title: 'Bridal Imitation Jewellery',
    description:
      'Every necklace, bangle, ring, and anklet is curated in 22K matte gold finish, Jadau Kundan, and uncut Victorian Polki styles to complement South Indian bridal silk attire.',
  },
  {
    number: '02.',
    title: 'Traditional & Festive Range',
    description:
      'From hand-carved temple Lakshmi chokers and long harams to pearl chains, jhumkas, and Vanki kemp rings, our Salem showroom carries coordinated sets for every ceremony.',
  },
  {
    number: '03.',
    title: 'Video Call Booking Available',
    description:
      'Customers who cannot visit our showroom in Salem, Tamil Nadu can connect through video call booking to inspect sets closely and choose designs comfortably from home.',
  },
];

export const AboutPage: React.FC = () => {
  usePageMeta(
    'About Us | VILVAH BRIDAL JEWELLERY | SALEM',
    'VILVAH BRIDAL JEWELLERY is the biggest bridal imitation jewellery showroom in Salem, Tamil Nadu, offering bridal and traditional jewellery collections with video call booking available.'
  );

  return (
    <div className="bg-[#064E3B] text-[#FAF8F2] min-h-screen">
      {/* Editorial Intro */}
      <section className="py-12 lg:py-20 border-b border-[#D4AF72]/30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-center">
          <Reveal className="lg:col-span-6 space-y-6">
            <p className="text-xs tracking-[0.16em] uppercase text-[#D4AF72] font-medium">
              About Us · {BUSINESS_INFO.brandFullHeader}
            </p>
            <h1 className="font-serif text-4xl sm:text-5xl lg:text-6xl font-medium leading-[1.06] text-[#FFFFFF]">
              The Biggest Bridal Imitation Jewellery Showroom in Salem, Tamil Nadu
            </h1>
            <p className="text-base text-[#FAF8F2]/85 leading-relaxed">
              {BUSINESS_INFO.brandName} is a dedicated bridal imitation jewellery showroom located in {BUSINESS_INFO.locationLabel}, offering extensive bridal and traditional jewellery collections crafted for weddings, receptions, and festive celebrations.
            </p>
            <p className="text-sm sm:text-base text-[#FAF8F2]/85 leading-relaxed">
              From grand bridal harams, temple chokers, and jhumkas to bangles, rings, chains, and bracelets, our collections are thoughtfully curated for comfort and timeless poise. Video call booking is available so customers can explore and select bridal jewellery remotely with guidance from our Salem showroom team.
            </p>
            <div className="pt-2 flex flex-wrap gap-3">
              <Link
                to="/shop"
                className="inline-flex items-center gap-2 px-7 py-3.5 bg-[#FFFFFF] text-[#064E3B] text-xs font-semibold tracking-wide hover:bg-[#FAF8F2] transition-colors"
              >
                Explore All Jewellery
                <ArrowRight className="w-4 h-4" />
              </Link>
              <a
                href={BUSINESS_INFO.phoneHref}
                className="inline-flex items-center gap-2 px-6 py-3.5 border border-[#D4AF72]/75 text-[#FFFFFF] text-xs font-medium hover:bg-[#0B6B50] transition-colors"
              >
                <Video className="w-4 h-4 text-[#D4AF72]" />
                Book a Video Call
              </a>
            </div>
          </Reveal>

          <Reveal delayMs={90} className="lg:col-span-6">
            <div className="aspect-[4/3] bg-[#FFFFFF] p-2 border border-[#D4AF72]/50 overflow-hidden">
              <ImageWithFallback
                src={ASSETS.jewelleryTrousseauSuite}
                alt="VILVAH BRIDAL JEWELLERY Salem bridal imitation jewellery trousseau suite"
                className="w-full h-full object-cover"
              />
            </div>
          </Reveal>
        </div>
      </section>

      {/* Showroom Highlights */}
      <section className="py-16 lg:py-24 bg-[#FAF8F2] text-[#242424] border-b border-[#D4AF72]/25">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
          <Reveal className="max-w-2xl space-y-3">
            <p className="text-xs tracking-[0.16em] uppercase text-[#0B6B50] font-medium">
              {BUSINESS_INFO.brandFullHeader}
            </p>
            <h2 className="font-serif text-3xl sm:text-4xl font-medium text-[#242424]">
              Bridal &amp; Traditional Jewellery Collections
            </h2>
          </Reveal>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {APPROACH_PILLARS.map((item, idx) => (
              <Reveal key={item.number} delayMs={idx * 70}>
                <div className="h-full p-7 bg-[#FFFFFF] border border-[#D4AF72]/35 space-y-3">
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
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* Video Call & Salem Visit Section */}
      <section className="py-16 lg:py-24 bg-[#064E3B] text-[#FAF8F2]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <Reveal className="lg:col-span-5 aspect-[3/4] bg-[#FFFFFF] p-2 border border-[#D4AF72]/50 overflow-hidden">
            <ImageWithFallback
              src={ASSETS.jewelleryKundanNecklace}
              alt="Jadau Kundan bridal haram and jhumkas at VILVAH BRIDAL JEWELLERY Salem"
              className="w-full h-full object-cover object-center"
            />
          </Reveal>
          <Reveal delayMs={80} className="lg:col-span-7 space-y-6 lg:pl-6">
            <div className="aspect-[4/3] bg-[#FFFFFF] p-2 border border-[#D4AF72]/50 overflow-hidden">
              <ImageWithFallback
                src={ASSETS.jewelleryTempleGoldBangles}
                alt="Temple matte gold Nakshi bangles"
                className="w-full h-full object-cover"
              />
            </div>
            <div className="space-y-4 pt-2">
              <h2 className="font-serif text-3xl text-[#FFFFFF]">
                Visit Our Salem Showroom or Book a Video Call
              </h2>
              <p className="text-sm sm:text-base text-[#FAF8F2]/85 leading-relaxed">
                Can&apos;t visit our showroom in Salem, Tamil Nadu? Discover your favourite bridal and traditional imitation jewellery up close over a live video call, or follow Google Maps directions to visit us in person.
              </p>
              <div className="flex flex-wrap items-center gap-3 pt-1">
                <a
                  href={BUSINESS_INFO.phoneHref}
                  className="inline-flex items-center gap-2 px-5 py-3 bg-[#FFFFFF] text-[#064E3B] text-xs font-semibold tracking-wide hover:bg-[#FAF8F2] transition-colors"
                >
                  <Phone className="w-3.5 h-3.5" />
                  Call {BUSINESS_INFO.phoneDisplay}
                </a>
                <a
                  href={BUSINESS_INFO.mapsHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-5 py-3 border border-[#D4AF72]/75 text-[#FFFFFF] text-xs font-medium hover:bg-[#0B6B50] transition-colors"
                >
                  <MapPin className="w-3.5 h-3.5 text-[#D4AF72]" />
                  Get Directions
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
            </div>
          </Reveal>
        </div>
      </section>
    </div>
  );
};

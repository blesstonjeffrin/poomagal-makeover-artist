import React from 'react';
import {Link} from 'react-router-dom';
import {ExternalLink, MapPin, MessageCircle, Phone, Video} from 'lucide-react';
import {BUSINESS_INFO} from '../data/siteData';
import {Reveal} from './Reveal';
import {BrandLogo} from './BrandLogo';

export const Footer: React.FC = () => {
  return (
    <footer className="bg-[#033D2E] text-[#FAF8F2] border-t border-[#D4AF72]/35">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-20">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-10 lg:gap-8">
          <Reveal className="lg:col-span-4 space-y-4">
            <Link
              to="/"
              className="inline-flex items-center gap-3.5 group"
            >
              <BrandLogo size="md" />
              <span className="font-serif text-xl sm:text-2xl font-medium tracking-tight text-[#FFFFFF] leading-snug">
                {BUSINESS_INFO.brandFullHeader}
              </span>
            </Link>
            <p className="text-sm text-[#FAF8F2]/85 leading-relaxed max-w-sm">
              {BUSINESS_INFO.tagline}
            </p>
            <div className="pt-2 flex flex-wrap gap-2.5">
              <a
                href={BUSINESS_INFO.phoneHref}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#064E3B] hover:bg-[#0B6B50] border border-[#D4AF72]/55 text-[#FFFFFF] text-xs font-medium transition-colors"
              >
                <Phone className="w-3.5 h-3.5 text-[#D4AF72]" />
                Call Now
              </a>
              <a
                href={BUSINESS_INFO.whatsappHref}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#064E3B] hover:bg-[#0B6B50] border border-[#D4AF72]/55 text-[#FFFFFF] text-xs font-medium transition-colors"
              >
                <MessageCircle className="w-3.5 h-3.5 text-[#D4AF72]" />
                WhatsApp
              </a>
              <a
                href={BUSINESS_INFO.mapsHref}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 border border-[#D4AF72]/70 text-[#D4AF72] hover:bg-[#064E3B] hover:text-[#FFFFFF] text-xs font-medium transition-colors"
              >
                <MapPin className="w-3.5 h-3.5" />
                Get Directions
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          </Reveal>

          <Reveal delayMs={70} className="lg:col-span-2 space-y-3">
            <h3 className="font-serif text-lg text-[#FFFFFF]">Quick Links</h3>
            <ul className="space-y-2.5 text-sm text-[#FAF8F2]/80">
              <li>
                <Link to="/" className="hover:text-[#D4AF72] transition-colors">
                  Home
                </Link>
              </li>
              <li>
                <Link to="/shop" className="hover:text-[#D4AF72] transition-colors">
                  All Jewellery
                </Link>
              </li>
              <li>
                <Link
                  to="/shop?category=Bridal%20Collection"
                  className="hover:text-[#D4AF72] transition-colors"
                >
                  Bridal Collection
                </Link>
              </li>
              <li>
                <Link
                  to="/shop?category=Latest%20Arrivals"
                  className="hover:text-[#D4AF72] transition-colors"
                >
                  New Arrivals
                </Link>
              </li>
              <li>
                <Link to="/about" className="hover:text-[#D4AF72] transition-colors">
                  About Us
                </Link>
              </li>
              <li>
                <Link to="/contact" className="hover:text-[#D4AF72] transition-colors">
                  Contact Us
                </Link>
              </li>
              <li>
                <Link to="/track-order" className="hover:text-[#D4AF72] transition-colors">
                  Track Order
                </Link>
              </li>
              <li>
                <Link to="/account" className="hover:text-[#D4AF72] transition-colors">
                  My Account
                </Link>
              </li>
            </ul>
          </Reveal>

          <Reveal delayMs={130} className="lg:col-span-3 space-y-3">
            <h3 className="font-serif text-lg text-[#FFFFFF]">Jewellery Categories</h3>
            <ul className="space-y-2.5 text-sm text-[#FAF8F2]/80">
              <li>
                <Link to="/shop?category=Bangles" className="hover:text-[#D4AF72] transition-colors">
                  Gold &amp; Kundan Bangles
                </Link>
              </li>
              <li>
                <Link to="/shop?category=Rings" className="hover:text-[#D4AF72] transition-colors">
                  Traditional &amp; Vanki Rings
                </Link>
              </li>
              <li>
                <Link to="/shop?category=Earrings" className="hover:text-[#D4AF72] transition-colors">
                  Chandbali, Jhumkas &amp; Studs
                </Link>
              </li>
              <li>
                <Link to="/shop?category=Necklaces" className="hover:text-[#D4AF72] transition-colors">
                  Harams &amp; Bridal Necklaces
                </Link>
              </li>
              <li>
                <Link to="/shop?category=Chains" className="hover:text-[#D4AF72] transition-colors">
                  Gold Chains &amp; Bracelets
                </Link>
              </li>
            </ul>
          </Reveal>

          <Reveal delayMs={190} className="lg:col-span-3 space-y-3">
            <h3 className="font-serif text-lg text-[#FFFFFF]">Contact</h3>
            <address className="not-italic text-sm text-[#FAF8F2]/85 leading-relaxed space-y-2.5">
              <p className="flex items-center gap-2.5">
                <Phone className="w-4 h-4 text-[#D4AF72] shrink-0" />
                <a
                  href={BUSINESS_INFO.phoneHref}
                  className="hover:text-[#FFFFFF] transition-colors tabular-nums font-medium"
                >
                  Phone: {BUSINESS_INFO.phoneDisplay}
                </a>
              </p>
              <p className="flex items-center gap-2.5">
                <Video className="w-4 h-4 text-[#D4AF72] shrink-0" />
                <span>{BUSINESS_INFO.videoCallLabel}</span>
              </p>
              <p className="flex items-start gap-2.5">
                <MapPin className="w-4 h-4 text-[#D4AF72] shrink-0 mt-1" />
                <span>{BUSINESS_INFO.locationLabel}</span>
              </p>
              <p className="pt-1">
                <a
                  href={BUSINESS_INFO.whatsappHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 text-xs text-[#D4AF72] hover:text-[#FFFFFF] underline underline-offset-4 transition-colors"
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  Chat on WhatsApp
                </a>
              </p>
            </address>
          </Reveal>
        </div>

        <Reveal
          delayMs={120}
          className="mt-14 pt-6 border-t border-[#D4AF72]/25 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-[#FAF8F2]/75"
        >
          <p>
            © {new Date().getFullYear()} {BUSINESS_INFO.brandFullHeader}. All rights reserved.
          </p>
          <p>
            {BUSINESS_INFO.locationLabel} · {BUSINESS_INFO.videoCallLabel}
          </p>
        </Reveal>
      </div>
    </footer>
  );
};

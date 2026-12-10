import React from 'react';
import {Link} from 'react-router-dom';
import {MapPin, MessageCircle, Phone} from 'lucide-react';
import {BUSINESS_INFO} from '../data/siteData';

export const Footer: React.FC = () => {
  return (
    <footer className="bg-[#033D2E] text-[#FAF8F2] border-t border-[#D4AF72]/35">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-20">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-10 lg:gap-8">
          <div className="lg:col-span-4 space-y-4">
            <Link to="/" className="font-serif text-3xl font-medium tracking-tight text-[#FFFFFF]">
              {BUSINESS_INFO.brandName}
            </Link>
            <p className="text-sm text-[#FAF8F2]/80 leading-relaxed max-w-sm">
              A curated ornaments and jewellery house in Vadakovai, Coimbatore—dedicated to handcrafted gold bangles, traditional rings, temple harams, bridal sets, and heirloom collections.
            </p>
            <p className="text-xs text-[#D4AF72]">
              {BUSINESS_INFO.googleProfileName}
            </p>
          </div>

          <div className="lg:col-span-2 space-y-3">
            <h3 className="font-serif text-lg text-[#FFFFFF]">Explore</h3>
            <ul className="space-y-2.5 text-sm text-[#FAF8F2]/80">
              <li>
                <Link to="/shop" className="hover:text-[#D4AF72] transition-colors">
                  All Ornaments
                </Link>
              </li>
              <li>
                <Link to="/shop?category=Bridal%20Collection" className="hover:text-[#D4AF72] transition-colors">
                  Bridal Collection
                </Link>
              </li>
              <li>
                <Link to="/shop?category=Traditional%20Collection" className="hover:text-[#D4AF72] transition-colors">
                  Traditional Collection
                </Link>
              </li>
              <li>
                <Link to="/shop?category=Latest%20Arrivals" className="hover:text-[#D4AF72] transition-colors">
                  Latest Arrivals
                </Link>
              </li>
              <li>
                <Link to="/gallery" className="hover:text-[#D4AF72] transition-colors">
                  Jewellery Lookbook
                </Link>
              </li>
              <li>
                <Link to="/about" className="hover:text-[#D4AF72] transition-colors">
                  About Poomagal
                </Link>
              </li>
            </ul>
          </div>

          <div className="lg:col-span-3 space-y-3">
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
          </div>

          <div className="lg:col-span-3 space-y-3">
            <h3 className="font-serif text-lg text-[#FFFFFF]">Coimbatore Showroom</h3>
            <address className="not-italic text-sm text-[#FAF8F2]/80 leading-relaxed space-y-2">
              <p className="flex items-start gap-2.5">
                <MapPin className="w-4 h-4 text-[#D4AF72] shrink-0 mt-1" />
                <span>{BUSINESS_INFO.fullAddress}</span>
              </p>
              <p className="flex items-center gap-2.5">
                <Phone className="w-4 h-4 text-[#D4AF72] shrink-0" />
                <a
                  href={BUSINESS_INFO.phoneHref}
                  className="hover:text-[#FFFFFF] transition-colors tabular-nums"
                >
                  {BUSINESS_INFO.phoneDisplay}
                </a>
              </p>
              <p className="flex items-center gap-2.5">
                <MessageCircle className="w-4 h-4 text-[#D4AF72] shrink-0" />
                <a
                  href={BUSINESS_INFO.whatsappHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-[#FFFFFF] transition-colors"
                >
                  WhatsApp Jewellery Concierge
                </a>
              </p>
            </address>
          </div>
        </div>

        <div className="mt-14 pt-6 border-t border-[#D4AF72]/25 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-[#FAF8F2]/70">
          <p>
            © {new Date().getFullYear()} {BUSINESS_INFO.brandName}. Fine Jewellery &amp; Bridal Ornaments, Coimbatore.
          </p>
          <p>
            Handcrafted 22K gold-tone ornaments, insured packaging &amp; curated trousseau collections.
          </p>
        </div>
      </div>
    </footer>
  );
};

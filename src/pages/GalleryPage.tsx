import React, {useMemo, useState} from 'react';
import {Link} from 'react-router-dom';
import {AnimatePresence, motion} from 'motion/react';
import {ChevronLeft, ChevronRight, Maximize2, X} from 'lucide-react';
import {GALLERY_ITEMS} from '../data/siteData';
import {GalleryCategory, GalleryItem} from '../types';
import {usePageMeta} from '../hooks/usePageMeta';
import {ImageWithFallback} from '../components/ImageWithFallback';

const GALLERY_TABS: ('All' | GalleryCategory)[] = [
  'All',
  'Bridal Ornaments',
  'Traditional',
  'Bangles & Rings',
  'Earrings & Necklaces',
];

export const GalleryPage: React.FC = () => {
  usePageMeta(
    'Jewellery Lookbook & Heritage Gallery | VILVAH BRIDAL JEWELLERY | SALEM',
    'Browse bridal ornaments, temple gold bangles, traditional rings, harams, and ghungroo anklets curated by VILVAH BRIDAL JEWELLERY in Salem, Tamil Nadu.'
  );

  const [activeTab, setActiveTab] = useState<'All' | GalleryCategory>('All');
  const [lightboxItem, setLightboxItem] = useState<GalleryItem | null>(null);

  const filteredItems = useMemo(() => {
    if (activeTab === 'All') return GALLERY_ITEMS;
    return GALLERY_ITEMS.filter((item) => item.category === activeTab);
  }, [activeTab]);

  const currentIndex = lightboxItem
    ? filteredItems.findIndex((i) => i.id === lightboxItem.id)
    : -1;

  const showPrev = () => {
    if (currentIndex < 0) return;
    const prevIdx =
      (currentIndex - 1 + filteredItems.length) % filteredItems.length;
    setLightboxItem(filteredItems[prevIdx]);
  };

  const showNext = () => {
    if (currentIndex < 0) return;
    const nextIdx = (currentIndex + 1) % filteredItems.length;
    setLightboxItem(filteredItems[nextIdx]);
  };

  return (
    <div className="bg-[#064E3B] text-[#FAF8F2] min-h-screen py-12 lg:py-20">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
        <div className="max-w-3xl space-y-4">
          <p className="text-xs tracking-wide text-[#D4AF72] font-medium">
            Jewellery Lookbook · Heritage Portfolio
          </p>
          <h1 className="font-serif text-4xl sm:text-5xl font-medium text-[#FFFFFF]">
            Curated Bridal &amp; Traditional Ornaments
          </h1>
          <p className="text-base text-[#FAF8F2]/85 leading-relaxed">
            Explore heirloom temple gold suites, Jadau Kundan harams, carved bangles, Vanki rings, and traditional anklets. Click any frame for full craftsmanship details.
          </p>
        </div>

        {/* Category Filter Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-4 pb-6 border-b border-[#D4AF72]/35">
          <div className="flex flex-wrap items-center gap-2">
            {GALLERY_TABS.map((tab) => {
              const active = activeTab === tab;
              return (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setActiveTab(tab)}
                  className={`px-4 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-[#FFFFFF] text-[#064E3B] font-semibold'
                      : 'bg-[#033D2E] border border-[#D4AF72]/35 text-[#FAF8F2] hover:bg-[#0B6B50]'
                  }`}
                >
                  {tab}
                </button>
              );
            })}
          </div>
          <span className="text-xs text-[#FAF8F2]/80 tabular-nums">
            {filteredItems.length} {filteredItems.length === 1 ? 'showcase' : 'showcases'}
          </span>
        </div>

        {/* Gallery Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 text-[#242424]">
          {filteredItems.map((item) => (
            <article
              key={item.id}
              className="group bg-[#FFFFFF] border border-[#D4AF72]/30 overflow-hidden flex flex-col hover:border-[#D4AF72] transition-colors"
            >
              <button
                type="button"
                onClick={() => setLightboxItem(item)}
                className="relative aspect-[4/3] bg-[#FAF8F2] overflow-hidden text-left cursor-zoom-in"
              >
                <ImageWithFallback
                  src={item.image}
                  alt={item.title}
                  className={`w-full h-full object-cover transition-transform duration-500 group-hover:scale-105 ${
                    item.imageFocus ?? 'object-center'
                  }`}
                />
                <span className="absolute top-3 right-3 w-9 h-9 bg-[#FFFFFF]/92 border border-[#D4AF72]/40 text-[#064E3B] inline-flex items-center justify-center opacity-90 group-hover:opacity-100">
                  <Maximize2 className="w-4 h-4" />
                </span>
              </button>
              <div className="p-5 space-y-1.5">
                <p className="text-xs text-[#0B6B50] font-medium">{item.category}</p>
                <h3 className="font-serif text-2xl text-[#242424]">
                  {item.title}
                </h3>
                <p className="text-xs text-[#242424]/75 leading-relaxed">
                  {item.caption}
                </p>
              </div>
            </article>
          ))}
        </div>
      </div>

      {/* Fullscreen Lightbox Modal */}
      <AnimatePresence>
        {lightboxItem && (
          <motion.div
            initial={{opacity: 0}}
            animate={{opacity: 1}}
            exit={{opacity: 0}}
            transition={{duration: 0.2}}
            className="fixed inset-0 z-50 bg-[#033D2E]/90 backdrop-blur-sm flex items-center justify-center p-4"
            onClick={() => setLightboxItem(null)}
          >
            <motion.div
              initial={{opacity: 0, scale: 0.97}}
              animate={{opacity: 1, scale: 1}}
              exit={{opacity: 0, scale: 0.97}}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-4xl bg-[#FFFFFF] text-[#242424] border border-[#D4AF72]/45 grid grid-cols-1 md:grid-cols-12 overflow-hidden max-h-[90vh]"
            >
              <div className="md:col-span-7 bg-[#FAF8F2] aspect-[4/3] md:aspect-auto relative">
                <ImageWithFallback
                  src={lightboxItem.image}
                  alt={lightboxItem.title}
                  className={`w-full h-full object-cover ${
                    lightboxItem.imageFocus ?? 'object-center'
                  }`}
                />
                {filteredItems.length > 1 && (
                  <>
                    <button
                      type="button"
                      onClick={showPrev}
                      aria-label="Previous showcase"
                      className="absolute left-3 top-1/2 -translate-y-1/2 w-10 h-10 bg-[#FFFFFF]/92 text-[#064E3B] flex items-center justify-center hover:bg-[#FFFFFF]"
                    >
                      <ChevronLeft className="w-5 h-5" />
                    </button>
                    <button
                      type="button"
                      onClick={showNext}
                      aria-label="Next showcase"
                      className="absolute right-3 top-1/2 -translate-y-1/2 w-10 h-10 bg-[#FFFFFF]/92 text-[#064E3B] flex items-center justify-center hover:bg-[#FFFFFF]"
                    >
                      <ChevronRight className="w-5 h-5" />
                    </button>
                  </>
                )}
              </div>

              <div className="md:col-span-5 p-6 sm:p-8 flex flex-col justify-between">
                <div className="space-y-4">
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-xs text-[#0B6B50] font-medium">
                      {lightboxItem.category}
                    </span>
                    <button
                      type="button"
                      onClick={() => setLightboxItem(null)}
                      aria-label="Close lightbox"
                      className="w-8 h-8 inline-flex items-center justify-center text-[#242424]/70 hover:text-[#064E3B]"
                    >
                      <X className="w-5 h-5" />
                    </button>
                  </div>

                  <h2 className="font-serif text-3xl text-[#242424]">
                    {lightboxItem.title}
                  </h2>

                  <p className="text-sm text-[#242424]/75 leading-relaxed">
                    {lightboxItem.caption}
                  </p>

                  <div className="p-4 bg-[#FAF8F2] border border-[#D4AF72]/35 space-y-1">
                    <p className="text-xs font-medium text-[#064E3B]">
                      Craftsmanship Notes
                    </p>
                    <p className="text-xs text-[#242424]/75">
                      {lightboxItem.lookNotes}
                    </p>
                  </div>
                </div>

                <div className="pt-6 mt-6 border-t border-[#D4AF72]/25">
                  <Link
                    to={lightboxItem.shopTo ?? '/shop'}
                    onClick={() => setLightboxItem(null)}
                    className="w-full inline-flex items-center justify-center py-3 px-5 bg-[#064E3B] hover:bg-[#0B6B50] text-[#FFFFFF] text-xs font-medium tracking-wide transition-colors"
                  >
                    Shop Similar Ornaments
                  </Link>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

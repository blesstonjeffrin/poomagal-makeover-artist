import React, {useEffect, useState} from 'react';
import {ArrowUp} from 'lucide-react';
import {usePrefersReducedMotion} from '../hooks/useScrollReveal';

/**
 * Floating emerald-and-gold back-to-top button that appears after scrolling down.
 */
export const BackToTopButton: React.FC = () => {
  const [visible, setVisible] = useState(false);
  const prefersReduced = usePrefersReducedMotion();

  useEffect(() => {
    let rafId = 0;

    const checkScroll = () => {
      rafId = 0;
      setVisible(window.scrollY > 420);
    };

    const onScroll = () => {
      if (rafId) return;
      rafId = window.requestAnimationFrame(checkScroll);
    };

    checkScroll();
    window.addEventListener('scroll', onScroll, {passive: true});

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', onScroll);
    };
  }, []);

  const handleClick = () => {
    window.scrollTo({
      top: 0,
      behavior: prefersReduced ? 'auto' : 'smooth',
    });
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      aria-label="Scroll back to top"
      aria-hidden={!visible}
      tabIndex={visible ? 0 : -1}
      className={`fixed bottom-16 right-4 z-30 w-10 h-10 rounded-full bg-[#064E3B] text-[#FFFFFF] border border-[#D4AF72]/65 shadow-lg inline-flex items-center justify-center transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] hover:bg-[#0B6B50] hover:border-[#D4AF72] hover:text-[#D4AF72] hover:-translate-y-0.5 hover:shadow-[0_12px_26px_-8px_rgba(212,175,114,0.45)] ${
        visible
          ? 'opacity-100 translate-y-0 scale-100 pointer-events-auto'
          : 'opacity-0 translate-y-3 scale-90 pointer-events-none'
      }`}
    >
      <ArrowUp className="w-4 h-4" strokeWidth={2} />
    </button>
  );
};

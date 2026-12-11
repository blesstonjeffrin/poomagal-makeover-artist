import React, {useEffect, useState} from 'react';
import {useLocation} from 'react-router-dom';

/**
 * Thin fixed champagne-gold reading/scroll progress indicator along the top edge.
 * Uses GPU scaleX updates throttled via requestAnimationFrame for zero scroll jank.
 */
export const ScrollProgressBar: React.FC = () => {
  const [progress, setProgress] = useState(0);
  const {pathname} = useLocation();

  useEffect(() => {
    let rafId = 0;

    const updateProgress = () => {
      rafId = 0;
      const doc = document.documentElement;
      const maxScroll = doc.scrollHeight - window.innerHeight;
      if (maxScroll <= 0) {
        setProgress(0);
        return;
      }
      const next = Math.min(1, Math.max(0, window.scrollY / maxScroll));
      setProgress(next);
    };

    const scheduleUpdate = () => {
      if (rafId) return;
      rafId = window.requestAnimationFrame(updateProgress);
    };

    updateProgress();
    window.addEventListener('scroll', scheduleUpdate, {passive: true});
    window.addEventListener('resize', scheduleUpdate, {passive: true});

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', scheduleUpdate);
      window.removeEventListener('resize', scheduleUpdate);
    };
  }, [pathname]);

  return (
    <div
      aria-hidden="true"
      className="fixed top-0 left-0 right-0 z-50 h-[3px] bg-[#033D2E]/55 pointer-events-none"
    >
      <div
        className="h-full w-full origin-left bg-[#D4AF72] shadow-[0_0_8px_rgba(212,175,114,0.45)] transition-transform duration-75 ease-out"
        style={{transform: `scaleX(${progress})`}}
      />
    </div>
  );
};

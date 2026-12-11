import {useEffect, useRef, useState} from 'react';

const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';

export function getPrefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia(REDUCED_MOTION_QUERY).matches;
}

/**
 * Tracks the user's prefers-reduced-motion accessibility preference reactively.
 */
export function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState<boolean>(getPrefersReducedMotion);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return;
    }
    const mq = window.matchMedia(REDUCED_MOTION_QUERY);
    const update = () => setReduced(mq.matches);
    update();
    if (typeof mq.addEventListener === 'function') {
      mq.addEventListener('change', update);
      return () => mq.removeEventListener('change', update);
    }
    mq.addListener(update);
    return () => mq.removeListener(update);
  }, []);

  return reduced;
}

interface InViewOnceOptions {
  threshold?: number;
  rootMargin?: string;
}

/**
 * Lightweight IntersectionObserver hook that reveals elements once when they
 * enter the viewport and disconnects immediately to prevent scroll replays.
 */
export function useInViewOnce<T extends HTMLElement = HTMLDivElement>({
  threshold = 0.08,
  rootMargin = '0px 0px -32px 0px',
}: InViewOnceOptions = {}) {
  const ref = useRef<T>(null);
  const prefersReduced = usePrefersReducedMotion();
  const [visible, setVisible] = useState<boolean>(prefersReduced);

  useEffect(() => {
    if (prefersReduced) {
      setVisible(true);
      return;
    }
    if (visible) return;

    const node = ref.current;
    if (!node || typeof IntersectionObserver === 'undefined') {
      setVisible(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setVisible(true);
            observer.disconnect();
            break;
          }
        }
      },
      {threshold, rootMargin}
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, [prefersReduced, visible, threshold, rootMargin]);

  return {ref, visible, prefersReduced};
}

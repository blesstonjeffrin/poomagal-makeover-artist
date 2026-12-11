import React from 'react';
import {useInViewOnce} from '../hooks/useScrollReveal';

interface RevealProps {
  children: React.ReactNode;
  className?: string;
  delayMs?: number;
  yOffsetClass?: string;
}

/**
 * Lightweight IntersectionObserver scroll-reveal wrapper.
 * Animates once with GPU opacity + transform fade-up on viewport entry
 * and respects prefers-reduced-motion.
 */
export const Reveal: React.FC<RevealProps> = ({
  children,
  className = '',
  delayMs = 0,
  yOffsetClass = 'translate-y-4',
}) => {
  const {ref, visible} = useInViewOnce<HTMLDivElement>();

  return (
    <div
      ref={ref}
      style={delayMs > 0 ? {transitionDelay: `${delayMs}ms`} : undefined}
      className={`transition-[opacity,transform] duration-[550ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${
        visible ? 'opacity-100 translate-y-0' : `opacity-0 ${yOffsetClass}`
      } ${className}`}
    >
      {children}
    </div>
  );
};

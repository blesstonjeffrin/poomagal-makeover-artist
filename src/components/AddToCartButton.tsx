import React, {useEffect, useRef, useState} from 'react';
import {AlertCircle, Check, Loader2} from 'lucide-react';

export type CartButtonStatus = 'idle' | 'loading' | 'success' | 'error';

interface AddToCartButtonProps {
  onAdd: () => Promise<{ok: boolean; message?: string}>;
  disabled?: boolean;
  className?: string;
  slideClassName?: string;
  children: React.ReactNode;
  outOfStockLabel?: string;
  onError?: (message: string | null) => void;
  onSuccessComplete?: () => void;
}

/**
 * Drop-in Add to Cart button with a 400ms left-to-right darker emerald sliding
 * hover layer, subtle icon nudge, click loading spinner ("Adding..."),
 * checkmark confirmation ("Added to Cart"), and duplicate-click protection.
 */
export const AddToCartButton: React.FC<AddToCartButtonProps> = ({
  onAdd,
  disabled = false,
  className = '',
  slideClassName = 'bg-[#033D2E]',
  children,
  outOfStockLabel = 'Out of Stock',
  onError,
  onSuccessComplete,
}) => {
  const [status, setStatus] = useState<CartButtonStatus>('idle');
  const [isHovered, setIsHovered] = useState(false);
  const processingRef = useRef(false);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
    };
  }, []);

  const handleClick = async () => {
    if (disabled || processingRef.current || status === 'loading') {
      return;
    }

    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }

    processingRef.current = true;
    setStatus('loading');
    onError?.(null);

    try {
      const result = await onAdd();
      if (result.ok) {
        setStatus('success');
        timerRef.current = window.setTimeout(() => {
          setStatus('idle');
          onSuccessComplete?.();
        }, 1700);
      } else {
        setStatus('error');
        onError?.(result.message ?? 'Could not add item to cart. Please try again.');
        timerRef.current = window.setTimeout(() => {
          setStatus('idle');
        }, 2400);
      }
    } catch {
      setStatus('error');
      onError?.('Could not add item to cart. Please try again.');
      timerRef.current = window.setTimeout(() => {
        setStatus('idle');
      }, 2400);
    } finally {
      processingRef.current = false;
    }
  };

  const showSlideLayer = !disabled && status === 'idle' && isHovered;

  return (
    <button
      type="button"
      disabled={disabled || status === 'loading'}
      onClick={handleClick}
      onPointerEnter={(e) => {
        if (e.pointerType === 'mouse') setIsHovered(true);
      }}
      onPointerLeave={(e) => {
        if (e.pointerType === 'mouse') setIsHovered(false);
      }}
      aria-busy={status === 'loading'}
      className={`group/cartbtn relative overflow-hidden ${className}`}
    >
      {!disabled && (
        <span
          aria-hidden="true"
          className={`pointer-events-none absolute inset-0 ${slideClassName} origin-left transition-transform duration-[400ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${
            showSlideLayer ? 'scale-x-100' : 'scale-x-0'
          }`}
        />
      )}

      <span className="relative z-10 inline-flex items-center justify-center gap-1.5">
        {disabled ? (
          outOfStockLabel
        ) : status === 'loading' ? (
          <>
            <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
            <span>Adding...</span>
          </>
        ) : status === 'success' ? (
          <>
            <Check className="w-3.5 h-3.5 text-[#D4AF72] shrink-0" />
            <span>Added to Cart</span>
          </>
        ) : status === 'error' ? (
          <>
            <AlertCircle className="w-3.5 h-3.5 shrink-0" />
            <span>Try Again</span>
          </>
        ) : (
          <span
            className={`inline-flex items-center justify-center gap-1.5 [&_svg]:transition-transform [&_svg]:duration-300 ${
              isHovered ? '[&_svg]:translate-x-0.5' : ''
            }`}
          >
            {children}
          </span>
        )}
      </span>
    </button>
  );
};

import React from 'react';
import {Link} from 'react-router-dom';
import {Check, Layers, ShoppingBag, Sparkles} from 'lucide-react';
import type {ComboOffer} from '../types';
import {useStore} from '../context/StoreContext';
import {formatINR} from '../hooks/usePageMeta';
import {calculateComboPricing} from '../utils/comboPricing';
import {AddToCartButton} from './AddToCartButton';
import {ImageWithFallback} from './ImageWithFallback';

interface ComboOfferCardProps {
  combo: ComboOffer;
}

export const ComboOfferCard: React.FC<ComboOfferCardProps> = ({combo}) => {
  const {products, addComboToCart} = useStore();
  const pricing = calculateComboPricing(combo, products);

  if (!pricing.isPurchasable) return null;

  return (
    <article className="group h-full flex flex-col rounded-2xl overflow-hidden bg-[#FFFFFF] border border-[#D4AF72]/45 text-[#242424] shadow-[0_14px_34px_-18px_rgba(2,44,34,0.28)] hover:border-[#C6A15B] hover:-translate-y-1 transition-all duration-300">
      {/* Combo Visual Banner + Mini Collage */}
      <div className="relative bg-[#FAF8F2] border-b border-[#D4AF72]/25 p-4">
        <div className="aspect-[16/10] max-h-[210px] w-full flex items-center justify-center overflow-hidden">
          <ImageWithFallback
            src={combo.image || pricing.resolvedItems[0]?.image || ''}
            alt={combo.name}
            className="w-full h-full max-h-full object-contain transition-transform duration-300 group-hover:scale-[1.04]"
          />
        </div>

        {/* Badges */}
        <div className="absolute top-3 left-3 flex flex-wrap items-center gap-1.5">
          <span className="px-2.5 py-1 rounded-full bg-[#064E3B] text-[#FFFFFF] text-[10px] font-semibold tracking-wider uppercase inline-flex items-center gap-1 shadow-xs">
            <Layers className="w-3 h-3 text-[#C6A15B]" />
            {pricing.totalPieceCount} Handpicked Pieces
          </span>
        </div>

        <span className="absolute top-3 right-3 px-2.5 py-1 rounded-full bg-[#D97706] text-[#FFFFFF] text-[10px] font-bold tracking-wide uppercase shadow-xs">
          {pricing.discountBadgeLabel}
        </span>

        {/* Included Piece Collage Strip */}
        <div className="mt-3 flex items-center justify-center gap-2">
          {pricing.resolvedItems.slice(0, 4).map((item) => (
            <Link
              key={item.productId}
              to={`/shop/${item.slug}`}
              title={item.name}
              className="w-12 h-12 rounded-lg bg-[#FFFFFF] border border-[#D4AF72]/45 p-1 flex items-center justify-center overflow-hidden hover:border-[#064E3B] transition-colors"
            >
              <ImageWithFallback
                src={item.image}
                alt={item.name}
                className="w-full h-full object-contain"
              />
            </Link>
          ))}
        </div>
      </div>

      {/* Combo Details */}
      <div className="p-5 sm:p-6 flex-1 flex flex-col justify-between gap-5">
        <div className="space-y-3.5">
          <div>
            <p className="text-[10px] tracking-[0.18em] uppercase text-[#0B6B50] font-semibold inline-flex items-center gap-1">
              <Sparkles className="w-3 h-3 text-[#C6A15B]" />
              Exclusive Bridal Combo Offer
            </p>
            <h3 className="font-serif text-2xl font-medium text-[#242424] mt-1 leading-snug">
              {combo.name}
            </h3>
            <p className="text-xs text-[#242424]/75 mt-1.5 leading-relaxed line-clamp-2">
              {combo.description}
            </p>
          </div>

          {/* Included Jewellery List */}
          <div className="rounded-xl bg-[#FAF8F2] border border-[#D4AF72]/35 p-3.5 space-y-2">
            <p className="text-[10px] font-semibold tracking-wider uppercase text-[#064E3B]">
              Included Jewellery Products
            </p>
            <ul className="space-y-1.5 text-xs">
              {pricing.resolvedItems.map((sub) => (
                <li
                  key={sub.productId}
                  className="flex items-center justify-between gap-2"
                >
                  <Link
                    to={`/shop/${sub.slug}`}
                    className="inline-flex items-center gap-1.5 text-[#242424] hover:text-[#064E3B] truncate"
                  >
                    <Check className="w-3.5 h-3.5 text-[#064E3B] shrink-0" />
                    <span className="truncate">
                      {sub.name}
                      {sub.quantity > 1 ? ` ×${sub.quantity}` : ''}
                    </span>
                  </Link>
                  <span className="tabular-nums text-[#77766F] shrink-0">
                    {formatINR(sub.price * sub.quantity)}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* Pricing Breakdown & Add Combo CTA */}
        <div className="space-y-3.5 pt-3 border-t border-[#D4AF72]/30">
          <div className="flex items-end justify-between gap-3">
            <div className="space-y-0.5">
              <p className="text-[11px] text-[#77766F] tabular-nums">
                Individual Price:{' '}
                <span className="line-through">
                  {formatINR(pricing.individualTotal)}
                </span>
              </p>
              <div className="flex items-baseline gap-2">
                <span className="text-xs font-medium text-[#064E3B]">
                  Combo Price:
                </span>
                <span className="text-2xl font-semibold text-[#064E3B] tabular-nums">
                  {formatINR(pricing.finalPrice)}
                </span>
              </div>
            </div>

            <div className="text-right">
              <span className="inline-block px-3 py-1 rounded-full bg-[#ECFDF5] border border-[#064E3B]/25 text-[#065F46] text-xs font-semibold tabular-nums">
                You Save {formatINR(pricing.discountAmount)}!
              </span>
            </div>
          </div>

          <AddToCartButton
            disabled={!pricing.isPurchasable}
            onAdd={() => addComboToCart(combo, 1, false)}
            className="w-full py-3 px-5 rounded-lg bg-[#064E3B] hover:bg-[#022C22] text-[#FFFFFF] text-xs font-semibold tracking-wider uppercase inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-75 shadow-xs"
          >
            <ShoppingBag className="w-4 h-4 text-[#C6A15B]" />
            <span>Add Combo to Cart</span>
          </AddToCartButton>
        </div>
      </div>
    </article>
  );
};

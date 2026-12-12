import type {ComboOffer} from '../types';
import {ASSETS} from './siteData';

export const COMBO_STORAGE_KEY = 'vilvah_combo_offers_v1';

/**
 * Sample Combo Offers used while Supabase backend integration is pending.
 * Uses existing catalog product IDs so pricing always tracks real catalogue prices.
 */
export const INITIAL_COMBO_OFFERS: ComboOffer[] = [
  {
    id: 'combo-royal-bridal',
    name: 'Royal Bridal Jewellery Combo',
    description:
      'Complete 3-piece South Indian bridal hand & bangle suite combining temple Nakshi gold bangles, Kundan hathphool cuffs, and a floral statement ring.',
    image: ASSETS.jewelleryTempleGoldBangles,
    items: [
      {productId: 'jwl-20', quantity: 1}, // ₹3,650
      {productId: 'jwl-19', quantity: 1}, // ₹3,400
      {productId: 'jwl-24', quantity: 1}, // ₹1,150 -> Total ₹8,200 | 15% = ₹1,230 off | Combo ₹6,970
    ],
    discountType: 'percentage',
    discountValue: 15,
    startDate: '2026-01-01',
    expiryDate: '2027-12-31',
    stockQuantity: 15,
    active: true,
    isSample: true,
    createdAt: '2026-12-01T09:00:00.000Z',
    updatedAt: '2026-12-01T09:00:00.000Z',
  },
  {
    id: 'combo-muhurtham-haram-trio',
    name: 'Muhurtham Temple Haram & Jhumka Combo',
    description:
      'Bridal Kundan haram paired with heirloom dome jhumkas and our classic South Indian Vanki ring for a ready-to-wear silk saree look.',
    image: ASSETS.jewelleryKundanNecklace,
    items: [
      {productId: 'jwl-1', quantity: 1},  // ₹4,900
      {productId: 'jwl-7', quantity: 1},  // ₹2,300
      {productId: 'jwl-25', quantity: 1}, // ₹980 -> Total ₹8,180 | 12% off
    ],
    discountType: 'percentage',
    discountValue: 12,
    startDate: '2026-01-01',
    expiryDate: '2027-12-31',
    stockQuantity: 12,
    active: true,
    isSample: true,
    createdAt: '2026-12-01T09:00:00.000Z',
    updatedAt: '2026-12-01T09:00:00.000Z',
  },
];

export function loadComboOffersFromStorage(): ComboOffer[] {
  try {
    const raw = localStorage.getItem(COMBO_STORAGE_KEY);
    if (!raw) return INITIAL_COMBO_OFFERS;
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return INITIAL_COMBO_OFFERS;
    return parsed as ComboOffer[];
  } catch {
    return INITIAL_COMBO_OFFERS;
  }
}

export function saveComboOffersToStorage(combos: ComboOffer[]): void {
  try {
    localStorage.setItem(COMBO_STORAGE_KEY, JSON.stringify(combos));
  } catch {
    // Ignore browser storage quota restrictions
  }
}

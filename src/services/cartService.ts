import {normalizeSupabaseError, requireSupabaseClient, supabase} from '../lib/supabase';
import type {CartItem, ComboOffer, ProductItem} from '../types';
import {calculateComboPricing} from '../utils/comboPricing';

interface DbCartItemRow {
  id: string;
  cart_id: string;
  product_id: string | null;
  combo_id: string | null;
  variant_id: string;
  quantity: number;
}

async function ensureUserCartId(userId: string): Promise<string> {
  const client = requireSupabaseClient();
  const {data: existing} = await client
    .from('carts')
    .select('id')
    .eq('user_id', userId)
    .maybeSingle();

  if (existing?.id) return existing.id as string;

  const {data: created, error} = await client
    .from('carts')
    .insert({user_id: userId})
    .select('id')
    .single();

  if (error || !created?.id) {
    throw new Error(normalizeSupabaseError(error, 'Unable to initialize shopping cart.'));
  }
  return created.id as string;
}

export async function loadUserCartFromDb(
  userId: string,
  products: ProductItem[],
  combos: ComboOffer[]
): Promise<CartItem[]> {
  if (!supabase) return [];
  const {data: cartRow} = await supabase
    .from('carts')
    .select('id')
    .eq('user_id', userId)
    .maybeSingle();

  if (!cartRow?.id) return [];

  const {data: rows, error} = await supabase
    .from('cart_items')
    .select('*')
    .eq('cart_id', cartRow.id)
    .order('created_at', {ascending: true});

  if (error) {
    throw new Error(normalizeSupabaseError(error, 'Unable to load saved cart.'));
  }

  const prodById = new Map(products.map((p) => [p.id, p]));
  const comboById = new Map(combos.map((c) => [c.id, c]));
  const result: CartItem[] = [];

  for (const row of (rows as DbCartItemRow[]) ?? []) {
    if (row.combo_id) {
      const combo = comboById.get(row.combo_id);
      if (!combo) continue;
      const pricing = calculateComboPricing(combo, products);
      if (!pricing.isPurchasable) continue;
      result.push({
        productId: combo.id,
        comboId: combo.id,
        itemType: 'combo',
        slug: '',
        name: combo.name,
        price: pricing.finalPrice,
        originalPrice: pricing.individualTotal,
        discountPercent: pricing.discountPercentEffective,
        image: combo.image || pricing.resolvedItems[0]?.image || '',
        variantId: 'combo-bundle',
        variantName: `${pricing.totalPieceCount} Pieces Combo · ${pricing.discountBadgeLabel}`,
        swatchHex: '#C6A15B',
        quantity: row.quantity,
        comboItems: pricing.resolvedItems,
        comboDiscountLabel: pricing.discountBadgeLabel,
        comboSavingsPerUnit: pricing.discountAmount,
      });
    } else if (row.product_id) {
      const prod = prodById.get(row.product_id);
      if (!prod || prod.status === 'inactive' || !prod.inStock) continue;
      const variant =
        prod.variants.find((v) => v.id === row.variant_id) ?? prod.variants[0];
      const unitPrice = Math.max(1, Math.round(prod.price + (variant?.priceDelta ?? 0)));
      const origPrice =
        typeof prod.originalPrice === 'number' && prod.originalPrice > prod.price
          ? Math.round(prod.originalPrice + (variant?.priceDelta ?? 0))
          : undefined;
      result.push({
        productId: prod.id,
        slug: prod.slug,
        name: prod.name,
        price: unitPrice,
        originalPrice: origPrice,
        discountPercent: prod.discountPercent ?? 0,
        image: prod.image,
        variantId: variant?.id ?? 'default',
        variantName: variant?.name ?? 'Standard Finish',
        swatchHex: variant?.swatchHex ?? '#C6A15B',
        quantity: Math.min(row.quantity, prod.stockQuantity ?? 99),
        itemType: 'product',
      });
    }
  }
  return result;
}

export async function upsertCartLineInDb(
  userId: string,
  item: {
    itemType: 'product' | 'combo';
    productId: string;
    variantId: string;
    quantity: number;
  }
): Promise<void> {
  if (!supabase) return;
  const cartId = await ensureUserCartId(userId);
  const qty = Math.max(1, Math.floor(item.quantity));

  if (item.itemType === 'combo') {
    const {data: existing} = await supabase
      .from('cart_items')
      .select('id')
      .eq('cart_id', cartId)
      .eq('combo_id', item.productId)
      .maybeSingle();

    if (existing?.id) {
      await supabase
        .from('cart_items')
        .update({quantity: qty})
        .eq('id', existing.id);
    } else {
      await supabase.from('cart_items').insert({
        cart_id: cartId,
        product_id: null,
        combo_id: item.productId,
        variant_id: 'combo-bundle',
        quantity: qty,
      });
    }
    return;
  }

  const {data: existing} = await supabase
    .from('cart_items')
    .select('id')
    .eq('cart_id', cartId)
    .eq('product_id', item.productId)
    .eq('variant_id', item.variantId)
    .maybeSingle();

  if (existing?.id) {
    await supabase
      .from('cart_items')
      .update({quantity: qty})
      .eq('id', existing.id);
  } else {
    await supabase.from('cart_items').insert({
      cart_id: cartId,
      product_id: item.productId,
      combo_id: null,
      variant_id: item.variantId || 'default',
      quantity: qty,
    });
  }
}

export async function removeCartLineInDb(
  userId: string,
  productId: string,
  variantId: string
): Promise<void> {
  if (!supabase) return;
  const {data: cartRow} = await supabase
    .from('carts')
    .select('id')
    .eq('user_id', userId)
    .maybeSingle();
  if (!cartRow?.id) return;

  if (variantId === 'combo-bundle') {
    await supabase
      .from('cart_items')
      .delete()
      .eq('cart_id', cartRow.id)
      .eq('combo_id', productId);
  } else {
    await supabase
      .from('cart_items')
      .delete()
      .eq('cart_id', cartRow.id)
      .eq('product_id', productId)
      .eq('variant_id', variantId);
  }
}

export async function clearUserCartInDb(userId: string): Promise<void> {
  if (!supabase) return;
  const {data: cartRow} = await supabase
    .from('carts')
    .select('id')
    .eq('user_id', userId)
    .maybeSingle();
  if (!cartRow?.id) return;
  await supabase.from('cart_items').delete().eq('cart_id', cartRow.id);
}

/**
 * Merges guest items into authenticated user's persisted cart safely without duplicating lines.
 */
export async function mergeGuestCartWithDb(
  userId: string,
  guestItems: CartItem[],
  products: ProductItem[],
  combos: ComboOffer[]
): Promise<CartItem[]> {
  if (!supabase) return guestItems;
  if (guestItems.length > 0) {
    const dbCurrent = await loadUserCartFromDb(userId, products, combos);
    for (const g of guestItems) {
      const existing = dbCurrent.find(
        (d) => d.productId === g.productId && d.variantId === g.variantId
      );
      const nextQty = existing ? Math.max(existing.quantity, g.quantity) : g.quantity;
      await upsertCartLineInDb(userId, {
        itemType: g.itemType === 'combo' ? 'combo' : 'product',
        productId: g.productId,
        variantId: g.variantId,
        quantity: nextQty,
      });
    }
  }
  return loadUserCartFromDb(userId, products, combos);
}

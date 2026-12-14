import {
  normalizeSupabaseError,
  requireSupabaseClient,
  supabase,
} from '../lib/supabase';
import type {ComboOffer} from '../types';

interface DbComboRow {
  id: string;
  name: string;
  description: string;
  image_url: string;
  discount_type: 'percentage' | 'fixed';
  discount_value: number;
  start_date: string;
  expiry_date: string;
  stock_quantity: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
  combo_offer_items?: {product_id: string; quantity: number}[];
}

function mapDbCombo(row: DbComboRow): ComboOffer {
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    image: row.image_url,
    items: (row.combo_offer_items ?? []).map((ci) => ({
      productId: ci.product_id,
      quantity: ci.quantity,
    })),
    discountType: row.discount_type,
    discountValue: Number(row.discount_value),
    startDate: row.start_date,
    expiryDate: row.expiry_date,
    stockQuantity: row.stock_quantity,
    active: row.is_active,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function fetchCombos(includeInactive = false): Promise<ComboOffer[]> {
  if (!supabase) return [];
  let q = supabase
    .from('combo_offers')
    .select('*, combo_offer_items(product_id, quantity)')
    .order('created_at', {ascending: false});

  if (!includeInactive) {
    q = q.eq('is_active', true);
  }

  const {data, error} = await q;
  if (error) {
    throw new Error(normalizeSupabaseError(error, 'Failed to load combo offers.'));
  }
  return ((data as DbComboRow[]) ?? []).map(mapDbCombo);
}

export async function adminSaveCombo(combo: ComboOffer): Promise<ComboOffer> {
  const client = requireSupabaseClient();
  const isUuid =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
      combo.id
    );

  const payload = {
    ...(isUuid ? {id: combo.id} : {}),
    name: combo.name.trim(),
    description: combo.description.trim(),
    image_url: combo.image.trim(),
    discount_type: combo.discountType,
    discount_value: combo.discountValue,
    start_date: combo.startDate,
    expiry_date: combo.expiryDate,
    stock_quantity: combo.stockQuantity ?? 15,
    is_active: combo.active,
  };

  const {data: saved, error} = isUuid
    ? await client
        .from('combo_offers')
        .update(payload)
        .eq('id', combo.id)
        .select('*')
        .single()
    : await client.from('combo_offers').insert(payload).select('*').single();

  if (error || !saved) {
    throw new Error(normalizeSupabaseError(error, 'Failed to save combo offer.'));
  }

  const savedId = (saved as DbComboRow).id;
  await client.from('combo_offer_items').delete().eq('combo_id', savedId);
  if (combo.items.length > 0) {
    const {error: itemsErr} = await client.from('combo_offer_items').insert(
      combo.items.map((item) => ({
        combo_id: savedId,
        product_id: item.productId,
        quantity: item.quantity,
      }))
    );
    if (itemsErr) {
      throw new Error(normalizeSupabaseError(itemsErr, 'Failed to save combo items.'));
    }
  }

  return {
    ...mapDbCombo(saved as DbComboRow),
    items: combo.items,
  };
}

export async function adminToggleComboStatus(
  comboId: string,
  active: boolean
): Promise<void> {
  const client = requireSupabaseClient();
  const {error} = await client
    .from('combo_offers')
    .update({is_active: active})
    .eq('id', comboId);
  if (error) {
    throw new Error(normalizeSupabaseError(error, 'Failed to update combo status.'));
  }
}

export async function adminDeleteCombo(comboId: string): Promise<void> {
  const client = requireSupabaseClient();
  const {error} = await client.from('combo_offers').delete().eq('id', comboId);
  if (error) {
    throw new Error(normalizeSupabaseError(error, 'Failed to delete combo offer.'));
  }
}

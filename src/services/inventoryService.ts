import {normalizeSupabaseError, requireSupabaseClient} from '../lib/supabase';
import type {DbInventoryLog} from '../types/database.types';

export async function adminAdjustProductStock(
  productId: string,
  newQuantity: number,
  notes = 'Admin stock adjustment'
): Promise<number> {
  const client = requireSupabaseClient();
  const {data, error} = await client.rpc('admin_adjust_stock', {
    p_product_id: productId,
    p_new_quantity: Math.max(0, Math.floor(newQuantity)),
    p_notes: notes,
  });
  if (error) {
    throw new Error(
      normalizeSupabaseError(error, 'Failed to update product inventory.')
    );
  }
  return Number(data ?? newQuantity);
}

export async function adminFetchInventoryLogs(
  limit = 50
): Promise<DbInventoryLog[]> {
  const client = requireSupabaseClient();
  const {data, error} = await client
    .from('inventory_logs')
    .select('*')
    .order('created_at', {ascending: false})
    .limit(limit);

  if (error) {
    throw new Error(
      normalizeSupabaseError(error, 'Unable to fetch inventory logs.')
    );
  }
  return (data as DbInventoryLog[]) ?? [];
}

import {normalizeSupabaseError, supabase} from '../lib/supabase';

export async function loadUserWishlistFromDb(userId: string): Promise<string[]> {
  if (!supabase) return [];
  const {data, error} = await supabase
    .from('wishlist')
    .select('product_id')
    .eq('user_id', userId)
    .order('created_at', {ascending: false});

  if (error) {
    throw new Error(normalizeSupabaseError(error, 'Failed to load wishlist.'));
  }
  return ((data as {product_id: string}[]) ?? []).map((r) => r.product_id);
}

export async function addWishlistItemInDb(
  userId: string,
  productId: string
): Promise<void> {
  if (!supabase) return;
  await supabase
    .from('wishlist')
    .upsert({user_id: userId, product_id: productId}, {onConflict: 'user_id,product_id'});
}

export async function removeWishlistItemInDb(
  userId: string,
  productId: string
): Promise<void> {
  if (!supabase) return;
  await supabase
    .from('wishlist')
    .delete()
    .eq('user_id', userId)
    .eq('product_id', productId);
}

export async function mergeGuestWishlistWithDb(
  userId: string,
  guestIds: string[]
): Promise<string[]> {
  if (!supabase) return guestIds;
  for (const pid of guestIds) {
    await addWishlistItemInDb(userId, pid);
  }
  return loadUserWishlistFromDb(userId);
}

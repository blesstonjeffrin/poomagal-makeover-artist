import {normalizeSupabaseError, requireSupabaseClient} from '../lib/supabase';
import type {DbAddress} from '../types/database.types';

export async function listUserAddresses(userId: string): Promise<DbAddress[]> {
  const client = requireSupabaseClient();
  const {data, error} = await client
    .from('addresses')
    .select('*')
    .eq('user_id', userId)
    .order('is_default', {ascending: false})
    .order('created_at', {ascending: false});

  if (error) {
    throw new Error(normalizeSupabaseError(error, 'Unable to load saved addresses.'));
  }
  return (data as DbAddress[]) ?? [];
}

export async function createUserAddress(
  userId: string,
  input: {
    full_name: string;
    phone: string;
    address_line: string;
    landmark?: string;
    city: string;
    state: string;
    pincode: string;
    is_default?: boolean;
  }
): Promise<DbAddress> {
  const client = requireSupabaseClient();
  if (input.is_default) {
    await client
      .from('addresses')
      .update({is_default: false})
      .eq('user_id', userId);
  }

  const {data, error} = await client
    .from('addresses')
    .insert({
      user_id: userId,
      full_name: input.full_name.trim(),
      phone: input.phone.trim(),
      address_line: input.address_line.trim(),
      landmark: input.landmark?.trim() ?? '',
      city: input.city.trim(),
      state: input.state.trim() || 'Tamil Nadu',
      pincode: input.pincode.trim(),
      is_default: Boolean(input.is_default),
    })
    .select('*')
    .single();

  if (error || !data) {
    throw new Error(normalizeSupabaseError(error, 'Failed to save address.'));
  }
  return data as DbAddress;
}

export async function deleteUserAddress(
  id: string,
  userId: string
): Promise<void> {
  const client = requireSupabaseClient();
  const {error} = await client
    .from('addresses')
    .delete()
    .eq('id', id)
    .eq('user_id', userId);
  if (error) {
    throw new Error(normalizeSupabaseError(error, 'Unable to delete address.'));
  }
}

export async function setDefaultUserAddress(
  id: string,
  userId: string
): Promise<void> {
  const client = requireSupabaseClient();
  await client.from('addresses').update({is_default: false}).eq('user_id', userId);
  const {error} = await client
    .from('addresses')
    .update({is_default: true})
    .eq('id', id)
    .eq('user_id', userId);
  if (error) {
    throw new Error(normalizeSupabaseError(error, 'Unable to set default address.'));
  }
}

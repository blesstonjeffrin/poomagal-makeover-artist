import {
  normalizeSupabaseError,
  requireSupabaseClient,
  supabase,
} from '../lib/supabase';
import type {CategoryRecord} from '../types';
import type {DbCategory} from '../types/database.types';

function slugify(value: string): string {
  return (
    value
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '') || 'category'
  );
}

function mapCategory(row: DbCategory): CategoryRecord {
  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    description: row.description,
    image: row.image_url ?? undefined,
    createdAt: row.created_at,
  };
}

export async function fetchCategories(
  includeInactive = false
): Promise<CategoryRecord[]> {
  if (!supabase) return [];
  let query = supabase
    .from('categories')
    .select('*')
    .order('display_order', {ascending: true})
    .order('created_at', {ascending: true});

  if (!includeInactive) {
    query = query.eq('is_active', true);
  }

  const {data, error} = await query;
  if (error) {
    throw new Error(normalizeSupabaseError(error, 'Failed to fetch categories.'));
  }
  return ((data as DbCategory[]) ?? []).map(mapCategory);
}

export async function adminCreateCategory(input: {
  name: string;
  description?: string;
  image?: string;
}): Promise<CategoryRecord> {
  const client = requireSupabaseClient();
  const name = input.name.trim();
  if (name.length < 2) {
    throw new Error('Category name must be at least 2 characters.');
  }
  const {data, error} = await client
    .from('categories')
    .insert({
      name,
      slug: slugify(name),
      description: (input.description ?? '').trim(),
      image_url: input.image?.trim() || null,
      is_active: true,
    })
    .select('*')
    .single();

  if (error || !data) {
    throw new Error(normalizeSupabaseError(error, 'Failed to create category.'));
  }
  return mapCategory(data as DbCategory);
}

export async function adminUpdateCategory(
  id: string,
  input: {name?: string; description?: string; image?: string; isActive?: boolean}
): Promise<CategoryRecord> {
  const client = requireSupabaseClient();
  const patch: Record<string, unknown> = {};
  if (typeof input.name === 'string' && input.name.trim()) {
    patch.name = input.name.trim();
    patch.slug = slugify(input.name.trim());
  }
  if (typeof input.description === 'string') {
    patch.description = input.description.trim();
  }
  if (typeof input.image === 'string') {
    patch.image_url = input.image.trim() || null;
  }
  if (typeof input.isActive === 'boolean') {
    patch.is_active = input.isActive;
  }

  const {data, error} = await client
    .from('categories')
    .update(patch)
    .eq('id', id)
    .select('*')
    .single();

  if (error || !data) {
    throw new Error(normalizeSupabaseError(error, 'Failed to update category.'));
  }
  return mapCategory(data as DbCategory);
}

export async function adminDeleteCategory(id: string): Promise<void> {
  const client = requireSupabaseClient();
  const {count} = await client
    .from('products')
    .select('id', {count: 'exact', head: true})
    .eq('category_id', id);

  if ((count ?? 0) > 0) {
    throw new Error(
      `Cannot delete category while ${count} product(s) are assigned to it.`
    );
  }

  const {error} = await client.from('categories').delete().eq('id', id);
  if (error) {
    throw new Error(normalizeSupabaseError(error, 'Failed to delete category.'));
  }
}

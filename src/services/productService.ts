import {
  normalizeSupabaseError,
  PRODUCT_IMAGES_BUCKET,
  requireSupabaseClient,
  supabase,
} from '../lib/supabase';
import {ASSETS} from '../data/siteData';
import type {ProductItem} from '../types';
import type {DbProduct} from '../types/database.types';
import {
  detectImageMimeFromMagicBytes,
  formatBytes,
  MAX_FINAL_UPLOAD_BYTES,
  mimeToExtension,
} from '../utils/imageOptimizer';

function slugify(value: string): string {
  return (
    value
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '') || 'ornament'
  );
}

export function mapDbProductToItem(row: DbProduct): ProductItem {
  const imgs = Array.isArray(row.product_images) ? row.product_images.filter(Boolean) : [];
  const orig =
    typeof row.original_price === 'number' && row.original_price > 0
      ? Math.round(row.original_price)
      : Math.round(row.price);
  const selling = Math.round(row.sale_price && row.sale_price > 0 ? row.sale_price : row.price);
  const discPct =
    row.discount_percent > 0
      ? row.discount_percent
      : orig > selling
      ? Math.round(((orig - selling) / orig) * 100)
      : 0;
  const stockQty = Math.max(0, Math.floor(row.stock_quantity ?? 0));

  return {
    id: row.id,
    slug: row.slug,
    sku: row.sku ?? undefined,
    name: row.name,
    category: row.category_name,
    craftStyle: row.craft_style || 'Temple Gold',
    subtitle: row.subtitle || row.short_description || '',
    description: row.description,
    ritualNote: row.ritual_note || 'Keep stored dry inside the velvet keepsake box.',
    price: selling,
    originalPrice: orig,
    discountPercent: discPct,
    discountLabel:
      row.discount_label ??
      (orig > selling ? `Save ₹${(orig - selling).toLocaleString('en-IN')}` : undefined),
    tag: row.tag ?? undefined,
    image: imgs[0] ?? ASSETS.jewelleryTrousseauSuite,
    secondaryImage: imgs[1] ?? imgs[0] ?? ASSETS.jewelleryTrousseauSuite,
    images: imgs,
    imageFocus: 'object-center',
    variants:
      Array.isArray(row.variants) && row.variants.length > 0
        ? row.variants
        : [{id: 'default', name: 'Standard Finish', swatchHex: '#C6A15B'}],
    specs: Array.isArray(row.specs) ? row.specs : [],
    rating: row.rating ?? 4.9,
    reviewCount: row.review_count ?? 12,
    stockQuantity: stockQty,
    inStock: stockQty > 0,
    status: row.is_active ? 'active' : 'inactive',
    isNewArrival: Boolean(row.is_new_arrival),
    featured: Boolean(row.featured),
    updatedAt: row.updated_at,
  };
}

export async function fetchProducts(
  includeInactive = false
): Promise<ProductItem[]> {
  if (!supabase) return [];
  let query = supabase
    .from('products')
    .select('*')
    .order('featured', {ascending: false})
    .order('created_at', {ascending: false});

  if (!includeInactive) {
    query = query.eq('is_active', true);
  }

  const {data, error} = await query;
  if (error) {
    throw new Error(normalizeSupabaseError(error, 'Failed to fetch jewellery catalogue.'));
  }
  return ((data as DbProduct[]) ?? []).map(mapDbProductToItem);
}

export async function fetchProductBySlug(
  slug: string
): Promise<ProductItem | null> {
  if (!supabase) return null;
  const {data, error} = await supabase
    .from('products')
    .select('*')
    .eq('slug', slug)
    .eq('is_active', true)
    .maybeSingle();

  if (error) {
    throw new Error(normalizeSupabaseError(error, 'Failed to load ornament.'));
  }
  return data ? mapDbProductToItem(data as DbProduct) : null;
}

export interface BatchUploadFailure {
  index: number;
  filename: string;
  error: string;
}

export interface BatchUploadResult {
  uploadedUrls: Array<string | null>;
  failures: BatchUploadFailure[];
}

export async function uploadSingleProductImageToStorage(
  file: File
): Promise<string> {
  const client = requireSupabaseClient();
  if (!file || file.size <= 0) {
    throw new Error(`"${file?.name || 'File'}" is empty.`);
  }
  if (file.size > MAX_FINAL_UPLOAD_BYTES) {
    throw new Error(
      `"${file.name}" (${formatBytes(file.size)}) exceeds the 5 MB Supabase Storage upload limit.`
    );
  }

  const verifiedMime = await detectImageMimeFromMagicBytes(file);
  if (!verifiedMime) {
    throw new Error(
      `Unsupported or invalid image file "${file.name}". Only genuine JPG, PNG, WEBP, and GIF images are allowed.`
    );
  }

  const ext = mimeToExtension(verifiedMime);
  const objectPath = `products/${crypto.randomUUID()}.${ext}`;

  const {error: uploadErr} = await client.storage
    .from(PRODUCT_IMAGES_BUCKET)
    .upload(objectPath, file, {
      cacheControl: '3600',
      contentType: verifiedMime,
      upsert: false,
    });

  if (uploadErr) {
    throw new Error(
      normalizeSupabaseError(uploadErr, `Failed to upload ${file.name}.`)
    );
  }

  const {data: pub} = client.storage
    .from(PRODUCT_IMAGES_BUCKET)
    .getPublicUrl(objectPath);
  return pub.publicUrl;
}

export async function uploadProductImageBatch(
  files: File[]
): Promise<BatchUploadResult> {
  requireSupabaseClient();
  if (!files || files.length === 0) {
    throw new Error('Please choose at least one image.');
  }
  if (files.length > 8) {
    throw new Error('You can upload up to 8 photos at a time.');
  }

  const uploadedUrls: Array<string | null> = new Array(files.length).fill(null);
  const failures: BatchUploadFailure[] = [];

  for (let i = 0; i < files.length; i += 1) {
    const file = files[i];
    try {
      uploadedUrls[i] = await uploadSingleProductImageToStorage(file);
    } catch (err) {
      failures.push({
        index: i,
        filename: file.name,
        error: err instanceof Error ? err.message : `Failed to upload ${file.name}.`,
      });
    }
  }

  return {uploadedUrls, failures};
}

export async function uploadProductImagesToStorage(
  files: File[]
): Promise<string[]> {
  const {uploadedUrls, failures} = await uploadProductImageBatch(files);
  if (failures.length > 0) {
    const firstErr = failures[0];
    if (uploadedUrls.every((url) => url === null)) {
      throw new Error(firstErr.error);
    }
    throw new Error(
      `Some photos failed to upload (${failures.map((f) => `${f.filename}: ${f.error}`).join('; ')}).`
    );
  }
  return uploadedUrls.filter((u): u is string => typeof u === 'string' && u.length > 0);
}

export async function deleteProductImageFromStorage(
  publicUrl: string
): Promise<void> {
  if (!supabase || !publicUrl.includes(`/object/public/${PRODUCT_IMAGES_BUCKET}/`)) {
    return;
  }
  const marker = `/object/public/${PRODUCT_IMAGES_BUCKET}/`;
  const idx = publicUrl.indexOf(marker);
  if (idx === -1) return;
  const objectPath = decodeURIComponent(publicUrl.slice(idx + marker.length));
  await supabase.storage.from(PRODUCT_IMAGES_BUCKET).remove([objectPath]);
}

export async function adminCreateProduct(input: {
  name: string;
  description: string;
  category: string;
  craftStyle?: string;
  subtitle?: string;
  images: string[];
  originalPrice: number;
  discountPercent: number;
  stockQuantity: number;
  status: 'active' | 'inactive';
  featured: boolean;
  isNewArrival: boolean;
}): Promise<ProductItem> {
  const client = requireSupabaseClient();
  const orig = Math.max(1, Math.round(input.originalPrice));
  const disc = Math.min(95, Math.max(0, Math.round(input.discountPercent || 0)));
  const selling =
    disc > 0 ? Math.max(1, Math.round(orig * (1 - disc / 100))) : orig;
  const stock = Math.max(0, Math.floor(input.stockQuantity || 0));

  const {data: catRow} = await client
    .from('categories')
    .select('id')
    .eq('name', input.category)
    .maybeSingle();

  const uniqueSlug = `${slugify(input.name)}-${Math.random().toString(36).slice(2, 6)}`;
  const sku = `VLV-${Math.floor(1000 + Math.random() * 9000)}`;

  const {data, error} = await client
    .from('products')
    .insert({
      category_id: catRow?.id ?? null,
      category_name: input.category,
      name: input.name.trim(),
      slug: uniqueSlug,
      craft_style: input.craftStyle?.trim() || 'Temple Gold',
      subtitle: input.subtitle?.trim() || '',
      short_description: input.subtitle?.trim() || '',
      description: input.description.trim(),
      sku,
      price: orig,
      sale_price: selling,
      original_price: orig,
      discount_percent: disc,
      discount_label:
        orig > selling ? `Save ₹${(orig - selling).toLocaleString('en-IN')}` : null,
      stock_quantity: stock,
      product_images: input.images,
      variants: [{id: 'default', name: 'Standard Finish', swatchHex: '#C6A15B'}],
      featured: input.featured,
      is_new_arrival: input.isNewArrival,
      is_active: input.status !== 'inactive',
    })
    .select('*')
    .single();

  if (error || !data) {
    throw new Error(normalizeSupabaseError(error, 'Failed to create ornament.'));
  }

  return mapDbProductToItem(data as DbProduct);
}

export async function adminUpdateProduct(
  id: string,
  input: {
    name?: string;
    description?: string;
    category?: string;
    craftStyle?: string;
    subtitle?: string;
    images?: string[];
    originalPrice?: number;
    discountPercent?: number;
    stockQuantity?: number;
    status?: 'active' | 'inactive';
    featured?: boolean;
    isNewArrival?: boolean;
  }
): Promise<ProductItem> {
  const client = requireSupabaseClient();
  const patch: Record<string, unknown> = {};

  if (typeof input.name === 'string' && input.name.trim()) {
    patch.name = input.name.trim();
  }
  if (typeof input.description === 'string') {
    patch.description = input.description.trim();
  }
  if (typeof input.category === 'string' && input.category.trim()) {
    patch.category_name = input.category.trim();
    const {data: catRow} = await client
      .from('categories')
      .select('id')
      .eq('name', input.category.trim())
      .maybeSingle();
    if (catRow?.id) patch.category_id = catRow.id;
  }
  if (typeof input.craftStyle === 'string') patch.craft_style = input.craftStyle;
  if (typeof input.subtitle === 'string') {
    patch.subtitle = input.subtitle;
    patch.short_description = input.subtitle;
  }
  if (Array.isArray(input.images) && input.images.length > 0) {
    patch.product_images = input.images;
  }

  if (typeof input.originalPrice === 'number') {
    const orig = Math.max(1, Math.round(input.originalPrice));
    const disc = Math.min(
      95,
      Math.max(0, Math.round(input.discountPercent ?? 0))
    );
    const selling =
      disc > 0 ? Math.max(1, Math.round(orig * (1 - disc / 100))) : orig;
    patch.price = orig;
    patch.original_price = orig;
    patch.sale_price = selling;
    patch.discount_percent = disc;
    patch.discount_label =
      orig > selling ? `Save ₹${(orig - selling).toLocaleString('en-IN')}` : null;
  }

  if (typeof input.stockQuantity === 'number') {
    const nextQty = Math.max(0, Math.floor(input.stockQuantity));
    await client.rpc('admin_adjust_stock', {
      p_product_id: id,
      p_new_quantity: nextQty,
      p_notes: 'Updated via Admin Product Management',
    });
  }

  if (input.status !== undefined) patch.is_active = input.status !== 'inactive';
  if (typeof input.featured === 'boolean') patch.featured = input.featured;
  if (typeof input.isNewArrival === 'boolean') {
    patch.is_new_arrival = input.isNewArrival;
  }

  if (Object.keys(patch).length === 0) {
    const {data: existing, error: fetchErr} = await client
      .from('products')
      .select('*')
      .eq('id', id)
      .single();
    if (fetchErr || !existing) {
      throw new Error(normalizeSupabaseError(fetchErr, 'Ornament not found.'));
    }
    return mapDbProductToItem(existing as DbProduct);
  }

  const {data, error} = await client
    .from('products')
    .update(patch)
    .eq('id', id)
    .select('*')
    .single();

  if (error || !data) {
    throw new Error(normalizeSupabaseError(error, 'Failed to update ornament.'));
  }
  return mapDbProductToItem(data as DbProduct);
}

export async function adminDeleteProduct(id: string): Promise<void> {
  const client = requireSupabaseClient();
  const {error} = await client.from('products').delete().eq('id', id);
  if (error) {
    throw new Error(normalizeSupabaseError(error, 'Failed to delete ornament.'));
  }
}

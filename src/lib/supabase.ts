import {createClient, type SupabaseClient} from '@supabase/supabase-js';

const supabaseUrl = (import.meta.env.VITE_SUPABASE_URL ?? '').trim();
const supabaseAnonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY ?? '').trim();

export const isSupabaseConfigured =
  supabaseUrl.length > 0 &&
  supabaseAnonKey.length > 0 &&
  !supabaseUrl.includes('YOUR_') &&
  !supabaseAnonKey.includes('YOUR_');

export const PRODUCT_IMAGES_BUCKET = 'product-images';

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    })
  : null;

/**
 * Normalizes Postgres / Auth / Storage errors into user-safe messages
 * without leaking table structures or raw credentials.
 */
export function normalizeSupabaseError(
  err: unknown,
  fallback = 'Unable to complete request. Please try again.'
): string {
  if (!err) return fallback;
  const raw =
    typeof err === 'string'
      ? err
      : typeof (err as {message?: unknown})?.message === 'string'
      ? String((err as {message: string}).message)
      : fallback;

  const lower = raw.toLowerCase();
  if (lower.includes('invalid login credentials')) {
    return 'Invalid email address or password. Please verify and try again.';
  }
  if (lower.includes('same_password') || lower.includes('different from the old password')) {
    return 'New password must be different from your current password.';
  }
  if (lower.includes('weak_password') || lower.includes('password should be at least')) {
    return 'Password does not meet security requirements. Choose a stronger password with at least 8 characters including letters and numbers.';
  }
  if (lower.includes('auth session missing') || lower.includes('jwt expired') || lower.includes('session not found')) {
    return 'Your administrator session has expired. Please sign in again.';
  }
  if (lower.includes('too many requests') || lower.includes('rate limit')) {
    return 'Too many authentication attempts. Please wait a moment and try again.';
  }
  if (lower.includes('user already registered')) {
    return 'An account with this email already exists. Please sign in instead.';
  }
  if (lower.includes('email not confirmed')) {
    return 'Please verify your email address via the confirmation link before signing in.';
  }
  if (lower.includes('row-level security') || lower.includes('permission denied')) {
    return 'You do not have permission to perform this action.';
  }
  if (lower.includes('network') || lower.includes('failed to fetch') || lower.includes('timed out')) {
    return 'Network error while connecting to the server. Please check your connection.';
  }
  return raw;
}

export function requireSupabaseClient(): SupabaseClient {
  if (!supabase) {
    throw new Error(
      'Supabase is not configured yet. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to your environment variables.'
    );
  }
  return supabase;
}

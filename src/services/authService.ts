import type {Session, User} from '@supabase/supabase-js';
import {
  normalizeSupabaseError,
  requireSupabaseClient,
  supabase,
} from '../lib/supabase';
import type {DbProfile} from '../types/database.types';

export interface AuthStateSnapshot {
  user: User | null;
  session: Session | null;
  profile: DbProfile | null;
  isAdmin: boolean;
}

export async function getSessionSnapshot(): Promise<AuthStateSnapshot> {
  if (!supabase) {
    return {user: null, session: null, profile: null, isAdmin: false};
  }
  const {data, error} = await supabase.auth.getSession();
  if (error || !data.session?.user) {
    return {user: null, session: null, profile: null, isAdmin: false};
  }
  const profile = await fetchUserProfile(data.session.user.id);
  return {
    user: data.session.user,
    session: data.session,
    profile,
    isAdmin: profile?.role === 'admin',
  };
}

export async function fetchUserProfile(
  userId: string
): Promise<DbProfile | null> {
  if (!supabase) return null;
  const {data, error} = await supabase
    .from('profiles')
    .select('*')
    .eq('id', userId)
    .maybeSingle();

  if (error) {
    throw new Error(normalizeSupabaseError(error, 'Unable to load profile.'));
  }
  return (data as DbProfile | null) ?? null;
}

export async function updateUserProfile(
  userId: string,
  patch: {
    full_name?: string;
    phone?: string;
    address?: string;
    city?: string;
    state?: string;
    pincode?: string;
  }
): Promise<DbProfile> {
  const client = requireSupabaseClient();
  const cleanPatch = {
    ...(patch.full_name !== undefined ? {full_name: patch.full_name.trim()} : {}),
    ...(patch.phone !== undefined ? {phone: patch.phone.trim()} : {}),
    ...(patch.address !== undefined ? {address: patch.address.trim()} : {}),
    ...(patch.city !== undefined ? {city: patch.city.trim()} : {}),
    ...(patch.state !== undefined ? {state: patch.state.trim()} : {}),
    ...(patch.pincode !== undefined ? {pincode: patch.pincode.trim()} : {}),
  };

  const {data, error} = await client
    .from('profiles')
    .update(cleanPatch)
    .eq('id', userId)
    .select('*')
    .single();

  if (error || !data) {
    throw new Error(normalizeSupabaseError(error, 'Unable to update profile.'));
  }
  return data as DbProfile;
}

export async function signUpCustomer(input: {
  fullName: string;
  email: string;
  phone: string;
  password: string;
}): Promise<{needsEmailConfirmation: boolean; user: User | null}> {
  const client = requireSupabaseClient();
  const {data, error} = await client.auth.signUp({
    email: input.email.trim(),
    password: input.password,
    options: {
      emailRedirectTo: `${window.location.origin}/account`,
      data: {
        full_name: input.fullName.trim(),
        phone: input.phone.trim(),
      },
    },
  });

  if (error) {
    throw new Error(normalizeSupabaseError(error, 'Registration failed.'));
  }

  return {
    needsEmailConfirmation: Boolean(data.user && !data.session),
    user: data.user ?? null,
  };
}

export async function signInUser(input: {
  email: string;
  password: string;
}): Promise<AuthStateSnapshot> {
  const client = requireSupabaseClient();
  const {data, error} = await client.auth.signInWithPassword({
    email: input.email.trim(),
    password: input.password,
  });

  if (error || !data.user) {
    throw new Error(normalizeSupabaseError(error, 'Invalid login credentials.'));
  }

  const profile = await fetchUserProfile(data.user.id);
  return {
    user: data.user,
    session: data.session,
    profile,
    isAdmin: profile?.role === 'admin',
  };
}

export async function signInSupabaseAdmin(input: {
  email: string;
  password: string;
}): Promise<AuthStateSnapshot> {
  const snapshot = await signInUser(input);
  const client = requireSupabaseClient();

  // Authoritative DB check via RLS-backed is_admin() RPC
  const {data: isAdminFlag, error} = await client.rpc('is_admin');
  if (error || isAdminFlag !== true || snapshot.profile?.role !== 'admin') {
    await client.auth.signOut();
    throw new Error(
      'Access denied: this account does not hold administrator privileges.'
    );
  }
  return {...snapshot, isAdmin: true};
}

export async function verifyCurrentSupabaseAdmin(): Promise<boolean> {
  if (!supabase) return false;
  const {data: sessionRes} = await supabase.auth.getSession();
  if (!sessionRes.session?.user) return false;
  const {data, error} = await supabase.rpc('is_admin');
  return !error && data === true;
}

export async function signOutUser(): Promise<void> {
  if (!supabase) return;
  const {error} = await supabase.auth.signOut();
  if (error) {
    throw new Error(normalizeSupabaseError(error, 'Failed to sign out.'));
  }
}

export async function sendPasswordReset(email: string): Promise<void> {
  const client = requireSupabaseClient();
  const {error} = await client.auth.resetPasswordForEmail(email.trim(), {
    redirectTo: `${window.location.origin}/reset-password`,
  });
  if (error) {
    throw new Error(
      normalizeSupabaseError(error, 'Unable to send password reset email.')
    );
  }
}

export async function sendAdminPasswordReset(email: string): Promise<void> {
  const client = requireSupabaseClient();
  const {error} = await client.auth.resetPasswordForEmail(email.trim(), {
    redirectTo: `${window.location.origin}/admin/reset-password`,
  });
  if (error) {
    throw new Error(
      normalizeSupabaseError(
        error,
        'Unable to process password recovery request.'
      )
    );
  }
}

export interface AdminAccountDetails {
  fullName: string;
  email: string;
  pendingNewEmail: string | null;
  role: 'admin' | 'customer';
  createdAt: string | null;
  emailVerified: boolean;
  emailConfirmedAt: string | null;
  statusLabel: 'Active';
}

export async function getAdminAccountDetails(): Promise<AdminAccountDetails> {
  const client = requireSupabaseClient();
  const {
    data: {user},
    error: userErr,
  } = await client.auth.getUser();

  if (userErr || !user || !user.email) {
    throw new Error('Administrator session expired. Please sign in again.');
  }

  const {data: isAdminFlag, error: rpcErr} = await client.rpc('is_admin');
  if (rpcErr || isAdminFlag !== true) {
    throw new Error('Unauthorized: administrator access required.');
  }

  const profile = await fetchUserProfile(user.id);
  if (!profile || profile.role !== 'admin') {
    throw new Error('Unauthorized: administrator access required.');
  }

  return {
    fullName: profile.full_name || 'Administrator',
    email: user.email,
    pendingNewEmail:
      (user as {new_email?: string | null}).new_email ?? null,
    role: 'admin',
    createdAt: user.created_at ?? profile.created_at ?? null,
    emailVerified: Boolean(user.email_confirmed_at),
    emailConfirmedAt: user.email_confirmed_at ?? null,
    statusLabel: 'Active',
  };
}

export async function updateAdminProfileName(
  fullName: string
): Promise<DbProfile> {
  const client = requireSupabaseClient();
  const cleanName = fullName.trim();
  if (cleanName.length < 2) {
    throw new Error('Full name must be at least 2 characters.');
  }

  const {
    data: {user},
  } = await client.auth.getUser();
  if (!user) {
    throw new Error('Administrator session expired. Please sign in again.');
  }

  const {data: isAdminFlag, error: rpcErr} = await client.rpc('is_admin');
  if (rpcErr || isAdminFlag !== true) {
    throw new Error('Unauthorized: administrator privileges required.');
  }

  return updateUserProfile(user.id, {full_name: cleanName});
}

export async function updateAdminAccountEmail(
  newEmail: string
): Promise<{confirmationSentTo: string}> {
  const client = requireSupabaseClient();
  const trimmed = newEmail.trim().toLowerCase();
  if (!trimmed || !trimmed.includes('@')) {
    throw new Error('Please enter a valid email address.');
  }

  const {
    data: {user},
  } = await client.auth.getUser();
  if (!user || !user.email) {
    throw new Error('Administrator session expired. Please sign in again.');
  }
  if (trimmed === user.email.toLowerCase()) {
    throw new Error('New email address matches your current email.');
  }

  const {data: isAdminFlag, error: rpcErr} = await client.rpc('is_admin');
  if (rpcErr || isAdminFlag !== true) {
    throw new Error('Unauthorized: administrator privileges required.');
  }

  const {error} = await client.auth.updateUser(
    {email: trimmed},
    {emailRedirectTo: `${window.location.origin}/admin/settings/profile`}
  );
  if (error) {
    throw new Error(
      normalizeSupabaseError(error, 'Unable to initiate email update.')
    );
  }

  return {confirmationSentTo: trimmed};
}

const AUTH_REQUEST_TIMEOUT_MS = 20000;

async function withAuthTimeout<T>(
  promise: Promise<T>,
  timeoutMessage = 'Authentication request timed out. Please check your internet connection and try again.'
): Promise<T> {
  let timerId: ReturnType<typeof setTimeout> | undefined;
  const timeoutPromise = new Promise<never>((_resolve, reject) => {
    timerId = globalThis.setTimeout(() => {
      reject(new Error(timeoutMessage));
    }, AUTH_REQUEST_TIMEOUT_MS);
  });
  try {
    return await Promise.race([promise, timeoutPromise]);
  } finally {
    if (timerId !== undefined) {
      globalThis.clearTimeout(timerId);
    }
  }
}

export async function changeVerifiedAdminPassword(input: {
  currentPassword: string;
  newPassword: string;
}): Promise<{email: string}> {
  const client = requireSupabaseClient();

  if (!input.currentPassword) {
    throw new Error('Please enter your current password.');
  }
  if (input.newPassword.length < 8) {
    throw new Error('New password must be at least 8 characters long.');
  }
  if (!/[A-Za-z]/.test(input.newPassword) || !/[0-9]/.test(input.newPassword)) {
    throw new Error(
      'New password must contain at least one letter and one number.'
    );
  }
  if (input.newPassword === input.currentPassword) {
    throw new Error(
      'New password must be different from your current password.'
    );
  }

  const {
    data: {user},
    error: userErr,
  } = await withAuthTimeout(client.auth.getUser());
  if (userErr || !user || !user.email) {
    throw new Error('Administrator session expired. Please sign in again.');
  }

  const {data: isAdminBefore, error: rpcErr} = await withAuthTimeout(
    Promise.resolve(client.rpc('is_admin'))
  );
  if (rpcErr || isAdminBefore !== true) {
    throw new Error('Unauthorized: administrator privileges required.');
  }

  // Re-authenticate current administrator identity with currentPassword before updating
  const {error: reauthErr} = await withAuthTimeout(
    client.auth.signInWithPassword({
      email: user.email,
      password: input.currentPassword,
    })
  );
  if (reauthErr) {
    const rawMsg = (reauthErr.message || '').toLowerCase();
    if (
      rawMsg.includes('invalid login credentials') ||
      rawMsg.includes('invalid_credentials')
    ) {
      throw new Error('Current password is incorrect. No changes were made.');
    }
    throw new Error(
      normalizeSupabaseError(
        reauthErr,
        'Unable to verify your current password. Please check your connection and try again.'
      )
    );
  }

  const {data: updData, error: updErr} = await withAuthTimeout(
    client.auth.updateUser({
      password: input.newPassword,
    })
  );
  if (updErr) {
    throw new Error(
      normalizeSupabaseError(updErr, 'Unable to update password.')
    );
  }
  if (!updData?.user) {
    throw new Error(
      'Password update did not return a confirmed user session. Please try again.'
    );
  }

  return {email: updData.user.email ?? user.email};
}

export async function updateAccountPassword(newPassword: string): Promise<void> {
  const client = requireSupabaseClient();
  const {error} = await client.auth.updateUser({password: newPassword});
  if (error) {
    throw new Error(
      normalizeSupabaseError(error, 'Unable to update password.')
    );
  }
}

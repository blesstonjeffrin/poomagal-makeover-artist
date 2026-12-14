import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from 'react';
import type {Session, User} from '@supabase/supabase-js';
import {isSupabaseConfigured, supabase} from '../lib/supabase';
import {
  fetchUserProfile,
  getSessionSnapshot,
  signOutUser,
} from '../services/authService';
import type {DbProfile} from '../types/database.types';

interface AuthContextValue {
  configured: boolean;
  loading: boolean;
  user: User | null;
  session: Session | null;
  profile: DbProfile | null;
  isAdmin: boolean;
  refreshProfile: () => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export const AuthProvider: React.FC<{children: React.ReactNode}> = ({
  children,
}) => {
  const [loading, setLoading] = useState(isSupabaseConfigured);
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<DbProfile | null>(null);

  const loadSnapshot = useCallback(async () => {
    if (!isSupabaseConfigured || !supabase) {
      setLoading(false);
      return;
    }
    try {
      const snap = await getSessionSnapshot();
      setUser(snap.user);
      setSession(snap.session);
      setProfile(snap.profile);
    } catch {
      setUser(null);
      setSession(null);
      setProfile(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadSnapshot();
    if (!supabase) return;

    const {data: sub} = supabase.auth.onAuthStateChange(
      (_event, nextSession) => {
        setSession(nextSession);
        setUser(nextSession?.user ?? null);
        if (nextSession?.user) {
          void fetchUserProfile(nextSession.user.id)
            .then((p) => setProfile(p))
            .catch(() => setProfile(null));
        } else {
          setProfile(null);
        }
        setLoading(false);
      }
    );

    return () => {
      sub.subscription.unsubscribe();
    };
  }, [loadSnapshot]);

  const refreshProfile = useCallback(async () => {
    if (!user) return;
    const p = await fetchUserProfile(user.id);
    setProfile(p);
  }, [user]);

  const handleSignOut = useCallback(async () => {
    await signOutUser();
    setUser(null);
    setSession(null);
    setProfile(null);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        configured: isSupabaseConfigured,
        loading,
        user,
        session,
        profile,
        isAdmin: profile?.role === 'admin',
        refreshProfile,
        signOut: handleSignOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuthContext(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuthContext must be used inside AuthProvider');
  }
  return ctx;
}

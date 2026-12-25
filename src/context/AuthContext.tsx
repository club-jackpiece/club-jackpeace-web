import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import type { Session } from '@supabase/supabase-js';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import * as api from '../lib/api';
import type { Profile } from '../types';

interface AuthUser {
  id: string;
  email: string | null;
}

interface AuthContextValue {
  /** 첫 세션 확인이 끝났는지 */
  ready: boolean;
  user: AuthUser | null;
  profile: Profile | null;
  /** 미리보기 모드(Supabase 미연결) 여부 */
  isDemo: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (input: {
    email: string;
    password: string;
    handle: string;
    displayName: string;
  }) => Promise<{ needsEmailConfirm: boolean }>;
  signInDemoGuest: () => Promise<void>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  updateProfile: (input: { display_name: string; bio: string }) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const isDemoMode = !isSupabaseConfigured;

export function AuthProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);

  const loadFromSession = useCallback(async (session: Session | null) => {
    const su = session?.user;
    if (!su) {
      setUser(null);
      setProfile(null);
      return;
    }
    setUser({ id: su.id, email: su.email ?? null });
    try {
      const p = await api.ensureMyProfile({
        id: su.id,
        email: su.email ?? null,
        user_metadata: (su.user_metadata ?? undefined) as Record<string, unknown> | undefined,
      });
      setProfile(p);
    } catch (e) {
      console.error('[auth] 프로필을 불러오지 못했습니다:', e);
      setProfile(null);
    }
  }, []);

  const loadDemoSession = useCallback(() => {
    const p = api.getDemoSessionProfile();
    if (p) {
      setUser({ id: p.id, email: '' });
      setProfile(p);
    } else {
      setUser(null);
      setProfile(null);
    }
  }, []);

  useEffect(() => {
    let active = true;

    if (isSupabaseConfigured && supabase) {
      supabase.auth
        .getSession()
        .then(async ({ data }) => {
          if (!active) return;
          await loadFromSession(data.session);
          if (active) setReady(true);
        })
        .catch(() => {
          if (active) setReady(true);
        });

      const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
        // onAuthStateChange 콜백 안에서 바로 다른 Supabase 호출을 하면 막히므로 다음 틱으로 미룹니다.
        setTimeout(() => {
          if (active) void loadFromSession(session);
        }, 0);
      });
      return () => {
        active = false;
        sub.subscription.unsubscribe();
      };
    }

    loadDemoSession();
    setReady(true);
    return () => {
      active = false;
    };
  }, [loadFromSession, loadDemoSession]);

  const refreshProfile = useCallback(async () => {
    if (isSupabaseConfigured && supabase) {
      const { data } = await supabase.auth.getSession();
      await loadFromSession(data.session);
    } else {
      loadDemoSession();
    }
  }, [loadFromSession, loadDemoSession]);

  const signIn = useCallback(
    async (email: string, password: string) => {
      await api.signInWithEmail(email, password);
      if (isSupabaseConfigured && supabase) {
        const { data } = await supabase.auth.getSession();
        await loadFromSession(data.session);
      } else {
        loadDemoSession();
      }
    },
    [loadFromSession, loadDemoSession]
  );

  const signUp = useCallback(
    async (input: { email: string; password: string; handle: string; displayName: string }) => {
      const result = await api.signUpWithEmail(input);
      if (isSupabaseConfigured && supabase) {
        const { data } = await supabase.auth.getSession();
        await loadFromSession(data.session);
      } else {
        loadDemoSession();
      }
      return result;
    },
    [loadFromSession, loadDemoSession]
  );

  const signInDemoGuest = useCallback(async () => {
    await api.signInAsDemoGuest();
    loadDemoSession();
  }, [loadDemoSession]);

  const signOut = useCallback(async () => {
    await api.signOutCurrent();
    if (!isSupabaseConfigured) loadDemoSession();
    else {
      setUser(null);
      setProfile(null);
    }
  }, [loadDemoSession]);

  const updateProfile = useCallback(
    async (input: { display_name: string; bio: string }) => {
      if (!user) throw new Error('로그인이 필요해요.');
      const updated = await api.updateMyProfile(user.id, input);
      setProfile(updated);
    },
    [user]
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      ready,
      user,
      profile,
      isDemo: isDemoMode,
      signIn,
      signUp,
      signInDemoGuest,
      signOut,
      refreshProfile,
      updateProfile,
    }),
    [ready, user, profile, signIn, signUp, signInDemoGuest, signOut, refreshProfile, updateProfile]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within <AuthProvider>');
  return ctx;
}

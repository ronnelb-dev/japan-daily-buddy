import { useCallback, useEffect, useMemo, useState, createContext, useContext, type ReactNode } from 'react';
import type { Session, User } from '@supabase/supabase-js';

import { isSupabaseConfigured, supabase } from '@/services/supabase/supabaseClient';

export type AuthActionResult = {
  ok: boolean;
  error?: string;
  message?: string;
};

type AuthContextValue = {
  user: User | null;
  currentUser: User | null;
  session: Session | null;
  loading: boolean;
  authAvailable: boolean;
  signIn: (email: string, password: string) => Promise<AuthActionResult>;
  signUp: (email: string, password: string) => Promise<AuthActionResult>;
  signOut: () => Promise<AuthActionResult>;
  resetPassword: (email: string) => Promise<AuthActionResult>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

function mapAuthError(error: unknown) {
  const message = error instanceof Error ? error.message : 'Something went wrong.';
  const normalized = message.toLowerCase();

  if (normalized.includes('invalid login credentials')) return 'Wrong email or password.';
  if (normalized.includes('email not confirmed')) return 'Please confirm your email first.';
  if (normalized.includes('already registered')) return 'That email is already registered.';
  if (normalized.includes('password should be at least')) return 'Password is too weak. Use at least 6 characters.';
  if (normalized.includes('invalid email')) return 'Enter a valid email address.';
  if (normalized.includes('network')) return 'Network error. Check your connection and try again.';

  return message;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;

    async function loadSession() {
      if (!supabase) {
        if (mounted) setLoading(false);
        return;
      }

      const { data, error } = await supabase.auth.getSession();

      if (!mounted) return;

      if (error) {
        setSession(null);
        setLoading(false);
        return;
      }

      setSession(data.session ?? null);
      setLoading(false);
    }

    void loadSession();

    if (!supabase) return () => {
      mounted = false;
    };

    const { data } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (mounted) {
        setSession(nextSession);
        setLoading(false);
      }
    });

    return () => {
      mounted = false;
      data.subscription.unsubscribe();
    };
  }, []);

  const signIn = useCallback(async (email: string, password: string): Promise<AuthActionResult> => {
    if (!supabase) return { ok: false, error: 'Online sign-in is not available right now. You can continue as a guest.' };
    const { error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    if (error) return { ok: false, error: mapAuthError(error) };
    return { ok: true };
  }, []);

  const signUp = useCallback(async (email: string, password: string): Promise<AuthActionResult> => {
    if (!supabase) return { ok: false, error: 'Online sign-in is not available right now. You can continue as a guest.' };
    const { error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
    });
    if (error) return { ok: false, error: mapAuthError(error) };
    return {
      ok: true,
      message: 'Check your email for a confirmation link if required.',
    };
  }, []);

  const signOut = useCallback(async (): Promise<AuthActionResult> => {
    if (!supabase) return { ok: false, error: 'Online sign-in is not available right now. You can continue as a guest.' };
    const { error } = await supabase.auth.signOut({ scope: 'local' });
    if (error) return { ok: false, error: mapAuthError(error) };
    return { ok: true };
  }, []);

  const resetPassword = useCallback(async (email: string): Promise<AuthActionResult> => {
    if (!supabase) return { ok: false, error: 'Online sign-in is not available right now. You can continue as a guest.' };
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: undefined,
    });
    if (error) return { ok: false, error: mapAuthError(error) };
    return { ok: true, message: 'If that email exists, a reset link was sent.' };
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user: session?.user ?? null,
      currentUser: session?.user ?? null,
      session,
      loading,
      authAvailable: isSupabaseConfigured,
      signIn,
      signUp,
      signOut,
      resetPassword,
    }),
    [loading, resetPassword, session, signIn, signOut, signUp],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const value = useContext(AuthContext);
  if (!value) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return value;
}

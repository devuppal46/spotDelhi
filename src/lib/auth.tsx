/**
 * Auth context — wraps the Supabase session lifecycle.
 *
 * Provides:
 *   { session, user, loading }
 *
 * Also hooks into AppState so Supabase can pause/resume token-refresh
 * (required for React Native — avoids spurious 401s when foregrounding).
 *
 * Usage:
 *   <AuthProvider>…</AuthProvider>
 *   const { session, user, loading } = useSession();
 */

import React, {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import { AppState, type AppStateStatus } from 'react-native';

import type { Session, User } from '@supabase/supabase-js';

import { supabase } from '@/lib/supabase';

// ─── Context ──────────────────────────────────────────────────────────────────

interface AuthContextValue {
  session: Session | null;
  user: User | null;
  /** True while we're waiting for the first getSession() response. */
  loading: boolean;
}

const AuthContext = createContext<AuthContextValue>({
  session: null,
  user: null,
  loading: true,
});

// ─── Provider ─────────────────────────────────────────────────────────────────

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const appState = useRef<AppStateStatus>(AppState.currentState as AppStateStatus);

  useEffect(() => {
    // 1. Load the persisted session from AsyncStorage.
    supabase.auth.getSession().then(({ data: { session: s } }) => {
      setSession(s);
      setLoading(false);
    });

    // 2. Subscribe to future auth state changes (sign-in, sign-out, token refresh).
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, s) => {
      setSession(s);
      // Once we get *any* auth event the initial load is definitely done.
      setLoading(false);
    });

    // 3. Pause / resume auto-refresh when the app goes to background / foreground.
    //    This is the standard Supabase React Native setup.
    const appStateSub = AppState.addEventListener('change', (nextState: AppStateStatus) => {
      if (appState.current.match(/inactive|background/) && nextState === 'active') {
        supabase.auth.startAutoRefresh();
      } else if (nextState.match(/inactive|background/)) {
        supabase.auth.stopAutoRefresh();
      }
      appState.current = nextState;
    });

    return () => {
      subscription.unsubscribe();
      appStateSub.remove();
    };
  }, []);

  return (
    <AuthContext.Provider value={{ session, user: session?.user ?? null, loading }}>
      {children}
    </AuthContext.Provider>
  );
}

// ─── Hook ─────────────────────────────────────────────────────────────────────

export function useSession(): AuthContextValue {
  return useContext(AuthContext);
}

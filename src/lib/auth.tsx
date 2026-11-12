import { resetAnalytics, trackEvent } from '@/lib/monitoring';
/**
 * Auth context — wraps the Supabase session lifecycle.
 *
 * Provides:
 *   { session, user, loading }
 *
 * Fix (Phase 2.1):
 *   - Don't call getSession() at all. onAuthStateChange fires synchronously
 *     on the first call with the stored session (INITIAL_SESSION event), so
 *     it is the single source of truth. Using both caused a race where
 *     getSession() could finish with null and set loading=false before the
 *     listener fired with the real session, leaving the user stuck on sign-in.
 *   - All events (SIGNED_IN, TOKEN_REFRESHED, SIGNED_OUT, INITIAL_SESSION,
 *     PASSWORD_RECOVERY, USER_UPDATED) are handled — session is updated for
 *     every event, not filtered.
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
import { useQueryClient } from '@tanstack/react-query';

import { supabase } from '@/lib/supabase';

// ─── Context ──────────────────────────────────────────────────────────────────

interface AuthContextValue {
  session: Session | null;
  user: User | null;
  /** True while we're waiting for the first INITIAL_SESSION event. */
  loading: boolean;
}

const AuthContext = createContext<AuthContextValue>({
  session: null,
  user: null,
  loading: true,
});

// ─── Provider ─────────────────────────────────────────────────────────────────

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const queryClient = useQueryClient();
  const sessionUserId = useRef<string | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const appState = useRef<AppStateStatus>(AppState.currentState as AppStateStatus);

  useEffect(() => {
    /**
     * onAuthStateChange fires synchronously on mount with INITIAL_SESSION
     * (the session restored from AsyncStorage). This is the only source of
     * truth — we skip getSession() entirely to avoid the race condition where
     * getSession() can resolve with null and set loading=false before the
     * listener delivers the stored session.
     */
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, s) => {
      const nextUserId = s?.user.id ?? null;
      if (event === 'SIGNED_IN' && nextUserId && sessionUserId.current !== nextUserId) trackEvent('sign_in');
      if (event === 'SIGNED_OUT') resetAnalytics();
      if (sessionUserId.current !== nextUserId) {
        queryClient.clear();
        sessionUserId.current = nextUserId;
      }
      // Update session for ALL events without filtering.
      setSession(s);
      // INITIAL_SESSION fires first — after that we're no longer loading.
      setLoading(false);
    });

    // Pause / resume auto-refresh when the app goes to background / foreground.
    // This is the standard Supabase React Native setup.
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
  }, [queryClient]);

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

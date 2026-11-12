import * as WebBrowser from 'expo-web-browser';
import { supabase } from '@/lib/supabase';

export const GOOGLE_CALLBACK = 'spotrn://auth/callback';
let activeRequest: Promise<'success' | 'cancelled'> | null = null;
let lastCallback: string | null = null;
let callbackExchange: Promise<void> | null = null;

/** Both the browser result and Router callback can arrive on Android. Exchange once. */
export function completeGoogleSignIn(callbackUrl: string): Promise<void> {
  if (callbackUrl === lastCallback && callbackExchange) return callbackExchange;
  let url: URL;
  try {
    url = new URL(callbackUrl);
  } catch {
    return Promise.reject(new Error('The sign-in link is invalid. Please start Google sign-in again.'));
  }
  if (url.protocol !== 'spotrn:' || url.host !== 'auth' || url.pathname !== '/callback') {
    return Promise.reject(new Error('Google returned an unexpected sign-in link. Please try again.'));
  }
  if (url.searchParams.has('error')) {
    return Promise.reject(new Error(url.searchParams.get('error') === 'access_denied'
      ? 'Google sign-in was cancelled. You can try again or use email.'
      : 'Google could not complete sign-in. Please try again.'));
  }
  const code = url.searchParams.get('code');
  if (!code) return Promise.reject(new Error('The sign-in link is incomplete. Please start Google sign-in again.'));
  lastCallback = callbackUrl;
  callbackExchange = (async () => {
    const flowId = url.searchParams.get('sb_flow_id');
    const { error } = await supabase.auth.exchangeCodeForSession(code, flowId ? { flowId } : undefined);
    if (error) throw error;
    // The AuthProvider listener receives the resulting session.
  })();
  return callbackExchange;
}

export function signInWithGoogle(): Promise<'success' | 'cancelled'> {
  if (activeRequest) return activeRequest;
  activeRequest = (async () => {
    const { data, error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: GOOGLE_CALLBACK,
        skipBrowserRedirect: true,
        queryParams: { prompt: 'select_account' },
      },
    });
    if (error) throw error;
    if (!data.url) throw new Error('Google sign-in is unavailable. Please try again or use email.');
    const result = await WebBrowser.openAuthSessionAsync(data.url, GOOGLE_CALLBACK);
    if (result.type === 'cancel' || result.type === 'dismiss') return 'cancelled';
    if (result.type !== 'success') throw new Error('Google sign-in did not finish. Please try again.');
    await completeGoogleSignIn(result.url);
    return 'success';
  })().finally(() => { activeRequest = null; });
  return activeRequest;
}

import { createClient, type Session, type SupabaseClient } from '@supabase/supabase-js';
import { useEffect, useState } from 'react';

// VITE_LOCAL_ONLY=1 runs the app without the account (everything in this browser), for testing.
const localOnly = import.meta.env.VITE_LOCAL_ONLY === '1';
const url = localOnly ? undefined : import.meta.env.VITE_SUPABASE_URL;
const key = localOnly ? undefined : import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

/**
 * The Supabase client, or null when .env.local has no project configured (the app then keeps
 * everything in this browser, as before). Only the publishable key is used here; row-level
 * security in the database is what keeps each person's quotes private.
 */
export const supabase: SupabaseClient | null =
  url && key
    ? createClient(url, key, {
        auth: {
          // Sign-in links come back with ?code=… (not #access_token=…), which keeps the app's
          // hash-based routes intact.
          flowType: 'pkce',
          // Handled in useSession instead, so a failed link can be explained on the sign-in page.
          detectSessionInUrl: false,
          persistSession: true,
          autoRefreshToken: true,
        },
      })
    : null;

/** Why the sign-in link just used didn't sign you in, in plain words. */
function explainLinkError(message: string): string {
  if (/code verifier|code_verifier|pkce/i.test(message)) {
    return "If you just confirmed your email, you're all set: sign in below with your password.";
  }
  if (/expired|invalid/i.test(message)) {
    return 'That email link has expired or was already used. If you were confirming your email, try signing in below; it may already be confirmed.';
  }
  return `That email link didn't work (${message}). Try signing in below.`;
}

/**
 * The signed-in session (undefined while checking, null when signed out), plus an explanation
 * when a sign-in link just failed. Sign-in links return with ?code=… (or ?error_description=…).
 */
export function useSession(): { session: Session | null | undefined; linkError: string | null } {
  const [session, setSession] = useState<Session | null | undefined>(supabase ? undefined : null);
  const [linkError, setLinkError] = useState<string | null>(null);

  useEffect(() => {
    if (!supabase) return;
    const auth = supabase.auth;
    const params = new URLSearchParams(location.search);
    const code = params.get('code');
    // Links from our email template: ?token_hash=…&type=email. These work in any browser.
    const tokenHash = params.get('token_hash');
    const linkType = (params.get('type') ?? 'email') as 'email' | 'magiclink' | 'signup';
    const urlError = params.get('error_description') ?? params.get('error');
    const tidy = () => {
      if (code || tokenHash || urlError) history.replaceState(null, '', location.pathname + location.hash);
    };

    void (async () => {
      if (urlError) setLinkError(explainLinkError(urlError));
      if (tokenHash) {
        const { error } = await auth.verifyOtp({ token_hash: tokenHash, type: linkType });
        if (error) setLinkError(explainLinkError(error.message));
      } else if (code) {
        const { error } = await auth.exchangeCodeForSession(code);
        if (error) setLinkError(explainLinkError(error.message));
      }
      tidy();
      const { data } = await auth.getSession();
      setSession(data.session);
    })();

    const { data } = auth.onAuthStateChange((_event, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);

  return { session, linkError };
}

/** Plain-words versions of Supabase's sign-in errors. */
export function explainAuthError(message: string): string {
  if (/invalid login credentials/i.test(message)) return "That email and password don't match. Check both and try again.";
  if (/email not confirmed/i.test(message)) return 'This account still needs its email confirmed. Check your inbox for the confirmation email.';
  if (/already registered|already exists/i.test(message)) return 'An account with this email already exists. Sign in instead.';
  if (/signups? not allowed|signup.*disabled/i.test(message)) return 'New accounts are closed. Sign in with your existing account.';
  if (/password should be at least|weak password|password.*characters/i.test(message)) return message;
  const wait = message.match(/after (\d+) seconds?/i);
  if (wait) return `Too many tries. Wait ${wait[1]} seconds and try again.`;
  return message;
}

export async function signInWithPassword(email: string, password: string): Promise<void> {
  if (!supabase) throw new Error('Supabase is not configured');
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) throw new Error(explainAuthError(error.message));
}

/** Creates the account. Returns true when signed in straight away, false when the email must be confirmed first. */
export async function createAccount(email: string, password: string): Promise<boolean> {
  if (!supabase) throw new Error('Supabase is not configured');
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: { emailRedirectTo: location.origin + location.pathname },
  });
  if (error) throw new Error(explainAuthError(error.message));
  return !!data.session;
}

export async function signOut(): Promise<void> {
  await supabase?.auth.signOut();
}

import { useState } from 'react';
import { createAccount, signInWithPassword } from '../lib/supabase';

/**
 * Email + password sign-in. The fields are marked up so browsers and phones offer to save the
 * password and fill it in next time. "Create your account" is only needed once.
 */
export function SignIn({
  linkError,
  title = 'The Quote Library',
  motto = 'All the passages fit to keep',
}: {
  linkError?: string | null;
  title?: string;
  motto?: string | null;
}) {
  const [mode, setMode] = useState<'signin' | 'create'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(linkError ?? null);
  const [confirmSent, setConfirmSent] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      if (mode === 'signin') await signInWithPassword(email.trim(), password);
      else if (!(await createAccount(email.trim(), password))) setConfirmSent(true);
      // On success the session listener shows the library.
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  const switchMode = (m: 'signin' | 'create') => {
    setMode(m);
    setError(null);
    setConfirmSent(false);
  };

  return (
    <div className="signin">
      <div className="masthead">
        <h1 className="masthead-title">{title}</h1>
        {motto && <p className="masthead-motto">{motto}</p>}
        <div className="dateline">
          <span>Subscribers only</span>
        </div>
      </div>

      {confirmSent ? (
        <div className="signin-body">
          <h2 className="signin-head">Confirm your email</h2>
          <p>
            We sent a confirmation email to <strong>{email.trim()}</strong>. Click its link (in any browser), then come back
            here and sign in.
          </p>
          <button className="button" onClick={() => switchMode('signin')}>
            Sign in
          </button>
        </div>
      ) : (
        <form className="signin-body" onSubmit={submit}>
          <h2 className="signin-head">{mode === 'signin' ? 'Sign in' : 'Create your account'}</h2>
          {mode === 'create' && <p className="muted">Choose a password. Your browser or phone can save it for you.</p>}
          <label className="field">
            <span>Email</span>
            <input
              type="email"
              name="email"
              required
              autoComplete="username"
              inputMode="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
            />
          </label>
          <label className="field">
            <span>Password {mode === 'create' && <small>(at least 8 characters)</small>}</span>
            <input
              type="password"
              name="password"
              required
              minLength={mode === 'create' ? 8 : undefined}
              autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </label>
          <button className="button" type="submit" disabled={busy || !email.trim() || !password}>
            {busy ? (mode === 'signin' ? 'Signing in…' : 'Creating…') : mode === 'signin' ? 'Sign in' : 'Create account'}
          </button>
          {error && <p className="error">{error}</p>}
          <p className="small muted signin-alt">
            {mode === 'signin' ? (
              <>
                First time here?{' '}
                <button type="button" className="link" onClick={() => switchMode('create')}>
                  Create your account
                </button>
              </>
            ) : (
              <>
                Already have an account?{' '}
                <button type="button" className="link" onClick={() => switchMode('signin')}>
                  Sign in
                </button>
              </>
            )}
          </p>
        </form>
      )}
    </div>
  );
}

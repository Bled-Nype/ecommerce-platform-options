'use client';
import { startTransition, useActionState } from 'react';
import { login, type FormState } from '../actions';

export default function LoginPage() {
  const [state, action, pending] = useActionState<FormState, FormData>(login, {});
  return (
    <main className="wrap" style={{ maxWidth: 380, paddingTop: 80 }}>
      <h1>Admin login</h1>
      <form className="form" onSubmit={(e) => { e.preventDefault(); const fd = new FormData(e.currentTarget); startTransition(() => action(fd)); }}>
        <label>Email</label>
        <input name="email" type="email" required autoComplete="username" />
        <label>Password</label>
        <input name="password" type="password" required autoComplete="current-password" />
        {state.error && <div className="err">{state.error}</div>}
        <button className="btn primary" disabled={pending} style={{ width: '100%', marginTop: 14 }}>
          {pending ? 'Signing in…' : 'Sign in'}
        </button>
      </form>
    </main>
  );
}

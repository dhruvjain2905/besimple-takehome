'use client';

import { useState, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';

function LoginForm() {
  const [password, setPassword] = useState('');
  const [error, setError] = useState(false);
  const searchParams = useSearchParams();

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    // Set cookie, then hard navigate so middleware re-checks
    document.cookie = `auth_token=${encodeURIComponent(password)}; path=/; max-age=${60 * 60 * 24 * 30}; SameSite=Lax`;
    const from = searchParams.get('from') || '/';
    window.location.href = from;
  };

  return (
    <div className="flex min-h-screen items-center justify-center px-6">
      <div className="w-full max-w-sm">
        <div className="mb-8 text-center">
          <h1
            className="text-5xl font-bold text-copper"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            AI Judge
          </h1>
          <p className="mt-2 text-sm text-muted">Enter the password to continue</p>
        </div>

        <form onSubmit={handleSubmit} className="rounded-2xl border border-border bg-card p-6 shadow-sm">
          <input
            type="password"
            value={password}
            onChange={(e) => { setPassword(e.target.value); setError(false); }}
            placeholder="Password"
            autoFocus
            className="w-full rounded-lg border border-border bg-background px-4 py-3 text-sm transition-colors focus:border-copper focus:outline-none"
          />
          {error && (
            <p className="mt-2 text-sm text-fail">Incorrect password</p>
          )}
          <button
            type="submit"
            disabled={!password}
            className="mt-4 w-full rounded-xl bg-gradient-to-br from-copper to-copper-light px-6 py-3 font-bold text-white shadow-lg shadow-copper/25 transition-all hover:shadow-xl hover:-translate-y-0.5 disabled:opacity-50"
          >
            Enter
          </button>
        </form>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={
      <div className="flex min-h-screen items-center justify-center text-muted">Loading...</div>
    }>
      <LoginForm />
    </Suspense>
  );
}

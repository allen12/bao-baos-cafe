'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';

export default function Login() {
  const router = useRouter();
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    const res = await fetch('/api/barista', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password }),
    });
    if (res.ok) router.refresh();
    else setError((await res.json().catch(() => ({}))).error || 'Could not log in.');
    setBusy(false);
  }

  return (
    <form className="login" onSubmit={submit}>
      <h1>Barista Login</h1>
      <input
        className="text-input"
        type="password"
        placeholder="Password"
        autoFocus
        value={password}
        onChange={(e) => setPassword(e.target.value)}
      />
      {error && <div className="banner error">{error}</div>}
      <button className="primary-btn" disabled={busy || !password}>
        Log in
      </button>
    </form>
  );
}

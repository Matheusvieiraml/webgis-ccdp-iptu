import React, { useState } from 'react';
import { Lock, User, Loader2 } from 'lucide-react';

interface LoginProps {
  onSuccess: (username: string) => void;
}

export function Login({ onSuccess }: LoginProps) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;
    setError('');
    setLoading(true);
    try {
      const res = await fetch('/api/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({ username, password }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || 'Não foi possível entrar. Tente novamente.');
        return;
      }
      onSuccess(data.username);
    } catch {
      setError('Sem conexão com o servidor. Tente novamente.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen w-full items-center justify-center bg-[#0a0f16] px-4 font-sans text-slate-200">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-sm space-y-6 rounded-2xl border border-white/10 bg-[#0d1520] p-8 shadow-2xl"
      >
        <div className="flex flex-col items-center gap-3">
          <img src="/img/LOGO.png" alt="Logo" className="h-16 w-auto object-contain" />
          <div className="text-center">
            <h1 className="text-lg font-bold uppercase tracking-[0.2em] text-yellow-400">IPTUS</h1>
            <p className="mt-1 text-[10px] uppercase tracking-widest text-slate-500">Acesso restrito</p>
          </div>
        </div>

        <div className="space-y-4">
          <label className="block">
            <span className="mb-1.5 block text-[10px] font-bold uppercase tracking-widest text-slate-400">
              Usuário
            </span>
            <div className="flex items-center gap-2 rounded-lg border border-white/10 bg-black/30 px-3 focus-within:border-yellow-400/60">
              <User size={14} className="text-slate-500" />
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                autoComplete="username"
                autoFocus
                required
                className="w-full bg-transparent py-2.5 text-sm text-white outline-none placeholder:text-slate-600"
                placeholder="seu usuário"
              />
            </div>
          </label>

          <label className="block">
            <span className="mb-1.5 block text-[10px] font-bold uppercase tracking-widest text-slate-400">
              Senha
            </span>
            <div className="flex items-center gap-2 rounded-lg border border-white/10 bg-black/30 px-3 focus-within:border-yellow-400/60">
              <Lock size={14} className="text-slate-500" />
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="current-password"
                required
                className="w-full bg-transparent py-2.5 text-sm text-white outline-none placeholder:text-slate-600"
                placeholder="••••••••"
              />
            </div>
          </label>
        </div>

        {error && (
          <div role="alert" className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-300">
            {error}
          </div>
        )}

        <button
          type="submit"
          disabled={loading}
          className="flex w-full items-center justify-center gap-2 rounded-lg bg-yellow-400 py-2.5 text-xs font-bold uppercase tracking-widest text-black transition-colors hover:bg-yellow-300 disabled:opacity-60"
        >
          {loading && <Loader2 size={14} className="animate-spin" />}
          Entrar
        </button>
      </form>
    </div>
  );
}

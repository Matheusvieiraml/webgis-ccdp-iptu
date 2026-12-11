import { useEffect, useState } from 'react';
import { LogOut } from 'lucide-react';
import App from './App';
import { Login } from './components/Login';

type Status = 'checking' | 'in' | 'out';

export default function AuthGate() {
  const [status, setStatus] = useState<Status>('checking');
  const [username, setUsername] = useState('');

  useEffect(() => {
    let cancelled = false;

    fetch('/api/me', { credentials: 'same-origin' })
      .then(async (res) => {
        if (cancelled) return;
        if (res.ok) {
          const data = await res.json();
          setUsername(data.username);
          setStatus('in');
        } else {
          setStatus('out');
        }
      })
      .catch(() => {
        if (!cancelled) setStatus('out');
      });

    // Disparado pelo App quando o servidor responde 401 (sessão expirada)
    const onUnauthorized = () => setStatus('out');
    window.addEventListener('iptus:unauthorized', onUnauthorized);

    return () => {
      cancelled = true;
      window.removeEventListener('iptus:unauthorized', onUnauthorized);
    };
  }, []);

  const handleLogout = async () => {
    try {
      await fetch('/api/logout', { method: 'POST', credentials: 'same-origin' });
    } finally {
      setStatus('out');
    }
  };

  if (status === 'checking') {
    return (
      <div className="flex min-h-screen w-full items-center justify-center bg-[#0a0f16]">
        <div className="h-3 w-3 animate-pulse rounded-full bg-yellow-400" />
      </div>
    );
  }

  if (status === 'out') {
    return (
      <Login
        onSuccess={(name) => {
          setUsername(name);
          setStatus('in');
        }}
      />
    );
  }

  return (
    <>
      <App />
      <button
        onClick={handleLogout}
        title={`Sair (${username})`}
        className="absolute right-4 top-4 z-30 flex items-center gap-2 rounded-full border border-white/10 bg-[#0d1520] px-3 py-2 text-[10px] font-bold uppercase tracking-widest text-slate-300 shadow-xl transition-colors hover:border-yellow-400/40 hover:text-yellow-400"
      >
        <LogOut size={12} />
        Sair
      </button>
    </>
  );
}

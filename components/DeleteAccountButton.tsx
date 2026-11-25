'use client';

import { useState } from 'react';
import { signOut } from 'next-auth/react';
import { Trash2, Loader2, AlertTriangle } from 'lucide-react';

export default function DeleteAccountButton() {
  const [confirming, setConfirming] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [error, setError] = useState('');

  const handleDelete = async () => {
    setIsDeleting(true);
    setError('');
    try {
      const res = await fetch('/api/user', { method: 'DELETE' });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || 'Failed to delete account');
      }
      await signOut({ callbackUrl: '/' });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong');
      setIsDeleting(false);
    }
  };

  if (!confirming) {
    return (
      <button
        type="button"
        onClick={() => setConfirming(true)}
        className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-rose-950/60 hover:bg-rose-900/80 border border-rose-500/40 text-rose-300 font-mono text-xs font-semibold transition-all"
      >
        <Trash2 className="w-4 h-4" />
        Delete account
      </button>
    );
  }

  return (
    <div className="p-4 rounded-xl bg-rose-950/40 border border-rose-500/50 space-y-3">
      <div className="flex items-start gap-2.5 text-rose-200 font-mono text-xs">
        <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
        <span>
          Are you sure? Your account and handle will be permanently deleted. Your past leaderboard scores will remain anonymized.
        </span>
      </div>

      {error && <p className="text-xs font-mono text-rose-400">{error}</p>}

      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={handleDelete}
          disabled={isDeleting}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-500 text-white font-mono text-xs font-bold transition-all disabled:opacity-50"
        >
          {isDeleting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Trash2 className="w-3.5 h-3.5" />}
          Confirm Delete
        </button>
        <button
          type="button"
          onClick={() => setConfirming(false)}
          disabled={isDeleting}
          className="px-4 py-2 rounded-lg bg-[#2A2A2A] hover:bg-[#333333] text-slate-300 font-mono text-xs transition-all"
        >
          Cancel
        </button>
      </div>
    </div>
  );
}

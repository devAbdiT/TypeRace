'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import SeasonCountdown from '@/components/SeasonCountdown';
import { Trophy, Users, ArrowRight, Check, X } from 'lucide-react';

interface TournamentSummary {
  id: string;
  name: string;
  size: number;
  mode: string;
  startsAt: string;
  registrationClosesAt: string;
  status: string;
  entriesCount: number;
  isRegistered: boolean;
  participants: Array<{ userId: string; username: string; ratingAtEntry: number }>;
  winnerUsername?: string | null;
}

export default function TournamentsClient({
  upcoming,
  past,
  isAuthenticated,
}: {
  upcoming: TournamentSummary | null;
  past: TournamentSummary[];
  isAuthenticated: boolean;
}) {
  const router = useRouter();
  const [registered, setRegistered] = useState(upcoming?.isRegistered ?? false);
  const [count, setCount] = useState(upcoming?.entriesCount ?? 0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const handleToggleRegister = async () => {
    if (!upcoming || busy) return;
    setBusy(true);
    setError('');
    try {
      const res = await fetch(`/api/tournaments/${upcoming.id}/register`, {
        method: registered ? 'DELETE' : 'POST',
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Action failed');
        return;
      }
      setRegistered(!registered);
      setCount((c) => (registered ? Math.max(0, c - 1) : c + 1));
      router.refresh();
    } catch {
      setError('Network error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="w-full max-w-4xl z-10 space-y-6 pb-16">
      {upcoming && (
        <section className="rounded-2xl bg-[#1A1A1A] border border-[#2A2A2A] p-6 space-y-5 shadow-2xl">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="p-3 rounded-xl bg-amber-500/15 border border-amber-500/30 text-amber-400">
                <Trophy className="w-6 h-6" />
              </div>
              <div>
                <p className="font-mono text-xs uppercase tracking-wider text-amber-400">
                  Weekly Single-Elimination · {upcoming.mode}
                </p>
                <h1 className="text-2xl font-black font-mono text-white">{upcoming.name}</h1>
              </div>
            </div>

            <SeasonCountdown endsAtIso={upcoming.startsAt} />
          </div>

          <div className="flex flex-wrap items-center gap-4 font-mono text-xs text-slate-300">
            <span className="inline-flex items-center gap-1.5">
              <Users className="w-4 h-4 text-blue-400" />
              {count} / {upcoming.size} registered
            </span>
            <span className="text-slate-500">·</span>
            <span>Status: {upcoming.status}</span>
          </div>

          {error && <p className="font-mono text-xs text-red-400">{error}</p>}

          <div className="flex flex-wrap gap-3">
            {upcoming.status === 'registration' && isAuthenticated && (
              <button
                type="button"
                disabled={busy}
                onClick={handleToggleRegister}
                className={`px-5 py-2.5 rounded-xl font-mono text-xs font-bold inline-flex items-center gap-2 cursor-pointer disabled:opacity-50 ${
                  registered
                    ? 'bg-neutral-800 border border-[#2A2A2A] text-slate-200 hover:bg-neutral-700'
                    : 'bg-blue-600 hover:bg-blue-500 text-white'
                }`}
              >
                {registered ? (
                  <>
                    <X className="w-4 h-4" /> Unregister
                  </>
                ) : (
                  <>
                    <Check className="w-4 h-4" /> Register
                  </>
                )}
              </button>
            )}

            {!isAuthenticated && upcoming.status === 'registration' && (
              <Link
                href="/signin"
                className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-mono text-xs font-bold inline-flex items-center gap-2"
              >
                Sign in to Register
              </Link>
            )}

            <Link
              href={`/tournaments/${upcoming.id}`}
              className="px-5 py-2.5 rounded-xl bg-[#121212] border border-[#2A2A2A] hover:border-blue-500/40 text-slate-200 font-mono text-xs font-bold inline-flex items-center gap-2"
            >
              View Bracket <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          {upcoming.participants.length > 0 && (
            <div className="pt-3 border-t border-[#262626] space-y-2">
              <p className="font-mono text-xs text-slate-400 uppercase tracking-wider">
                Registered Players
              </p>
              <div className="flex flex-wrap gap-2">
                {upcoming.participants.map((p) => (
                  <span
                    key={p.userId}
                    className="px-3 py-1 rounded-full bg-[#121212] border border-[#242424] font-mono text-xs text-slate-200"
                  >
                    {p.username} <span className="text-slate-500">({p.ratingAtEntry})</span>
                  </span>
                ))}
              </div>
            </div>
          )}
        </section>
      )}

      {past.length > 0 && (
        <section className="rounded-2xl bg-[#1A1A1A] border border-[#2A2A2A] p-6 space-y-4">
          <h2 className="font-mono text-xs uppercase tracking-wider text-slate-400">
            Past Tournaments
          </h2>
          <div className="space-y-2">
            {past.map((t) => (
              <Link
                key={t.id}
                href={`/tournaments/${t.id}`}
                className="flex items-center justify-between px-4 py-3 rounded-xl bg-[#121212] border border-[#242424] hover:border-blue-500/40 font-mono text-xs transition-colors"
              >
                <div>
                  <span className="font-bold text-white">{t.name}</span>
                  <span className="text-slate-500 ml-2">
                    ({t.entriesCount} players · {t.status})
                  </span>
                </div>
                <div className="flex items-center gap-3">
                  {t.winnerUsername && (
                    <span className="text-amber-300 font-bold">👑 {t.winnerUsername}</span>
                  )}
                  <ArrowRight className="w-4 h-4 text-slate-400" />
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

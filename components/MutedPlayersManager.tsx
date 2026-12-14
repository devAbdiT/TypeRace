'use client';

import { useState } from 'react';
import { getMutedPlayers, type MutedPlayerEntry } from '@/components/ChatPanel';
import { Eye, Volume2 } from 'lucide-react';

const MUTED_STORAGE_KEY = 'typerace-muted-players';

export default function MutedPlayersManager() {
  const [mutedList, setMutedList] = useState<MutedPlayerEntry[]>(() => getMutedPlayers());

  const handleUnmute = (playerId: string) => {
    const next = mutedList.filter((m) => m.playerId !== playerId);
    setMutedList(next);
    try {
      localStorage.setItem(MUTED_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage errors
    }
  };

  return (
    <div className="pt-6 border-t border-[#2A2A2A] space-y-3">
      <div className="flex items-center gap-2 text-slate-300 font-mono text-xs uppercase tracking-wider font-bold">
        <Volume2 className="w-4 h-4 text-blue-400" /> Muted Chat Players
      </div>
      {mutedList.length === 0 ? (
        <p className="text-xs text-slate-500 font-mono">
          You haven&apos;t hidden chat messages from anyone.
        </p>
      ) : (
        <div className="space-y-2">
          {mutedList.map((m) => (
            <div
              key={m.playerId}
              className="flex items-center justify-between px-4 py-2.5 rounded-xl bg-[#141414] border border-[#2A2A2A] font-mono text-xs"
            >
              <span className="text-slate-200">{m.username}</span>
              <button
                type="button"
                onClick={() => handleUnmute(m.playerId)}
                className="px-3 py-1.5 rounded-lg bg-blue-600/20 border border-blue-500/40 text-blue-300 hover:bg-blue-600/30 inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Eye className="w-3.5 h-3.5" /> Unmute
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

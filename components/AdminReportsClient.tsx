'use client';

import { useState } from 'react';
import { ShieldAlert, Check, VolumeX } from 'lucide-react';

export interface AdminReportRow {
  id: string;
  roomCode: string;
  reason: string;
  details: string | null;
  targetPlayerId: string;
  targetUserId: string | null;
  createdAt: string;
}

export default function AdminReportsClient({
  initialReports,
}: {
  initialReports: AdminReportRow[];
}) {
  const [reports, setReports] = useState<AdminReportRow[]>(initialReports);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState('');

  const handleAction = async (id: string, action: 'dismiss' | 'mute_24h' | 'mute_7d') => {
    setBusyId(id);
    setFeedback('');
    try {
      const res = await fetch(`/api/admin/reports/${id}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback(data.error || 'Failed to action report');
        return;
      }
      setReports((prev) => prev.filter((r) => r.id !== id));
      setFeedback(`Report ${action.replace('_', ' ')} applied.`);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="w-full max-w-4xl z-10 space-y-6 pb-12">
      <div className="flex items-center gap-3">
        <div className="p-2.5 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-400">
          <ShieldAlert className="w-6 h-6" />
        </div>
        <div>
          <h1 className="text-2xl font-black font-mono text-white">Moderation Queue</h1>
          <p className="text-xs font-mono text-slate-400">
            Open player reports ({reports.length})
          </p>
        </div>
      </div>

      {feedback && (
        <div className="px-4 py-3 rounded-xl bg-blue-500/15 border border-blue-500/30 text-blue-200 font-mono text-xs">
          {feedback}
        </div>
      )}

      {reports.length === 0 ? (
        <div className="p-8 rounded-2xl bg-[#1A1A1A] border border-[#2A2A2A] text-center font-mono text-sm text-slate-400">
          No open reports right now.
        </div>
      ) : (
        <div className="space-y-3">
          {reports.map((r) => (
            <div
              key={r.id}
              className="p-5 rounded-2xl bg-[#1A1A1A] border border-[#2A2A2A] space-y-3 font-mono text-xs"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="px-2.5 py-0.5 rounded-full bg-rose-500/15 border border-rose-500/30 text-rose-300 font-bold uppercase">
                    {r.reason}
                  </span>
                  <span className="text-slate-400">Room {r.roomCode}</span>
                </div>
                <span className="text-slate-500">
                  {new Date(r.createdAt).toLocaleString()}
                </span>
              </div>

              {r.details && (
                <div className="p-3 rounded-xl bg-[#121212] border border-[#242424] text-slate-200 break-words">
                  {r.details}
                </div>
              )}

              <div className="flex flex-wrap gap-2 pt-1">
                <button
                  type="button"
                  disabled={busyId === r.id}
                  onClick={() => handleAction(r.id, 'dismiss')}
                  className="px-3.5 py-2 rounded-xl border border-[#2A2A2A] text-slate-300 hover:bg-neutral-800 inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <Check className="w-3.5 h-3.5" /> Dismiss
                </button>
                <button
                  type="button"
                  disabled={busyId === r.id}
                  onClick={() => handleAction(r.id, 'mute_24h')}
                  className="px-3.5 py-2 rounded-xl bg-amber-600/20 border border-amber-500/40 text-amber-300 hover:bg-amber-600/30 inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <VolumeX className="w-3.5 h-3.5" /> Mute 24h
                </button>
                <button
                  type="button"
                  disabled={busyId === r.id}
                  onClick={() => handleAction(r.id, 'mute_7d')}
                  className="px-3.5 py-2 rounded-xl bg-rose-600/20 border border-rose-500/40 text-rose-300 hover:bg-rose-600/30 inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <VolumeX className="w-3.5 h-3.5" /> Mute 7 days
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

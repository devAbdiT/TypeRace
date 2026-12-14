'use client';

import { useState } from 'react';
import { Flag, X, CheckCircle2 } from 'lucide-react';

export interface ReportTarget {
  targetPlayerId: string;
  targetUsername: string;
  messageId?: string;
  messagePreview?: string;
}

interface ReportModalProps {
  roomId: string;
  reporterPlayerId: string;
  target: ReportTarget | null;
  onClose: () => void;
}

const REASONS = [
  { value: 'harassment', label: 'Harassment or abusive language' },
  { value: 'spam', label: 'Spam, links, or flooding' },
  { value: 'inappropriate_name', label: 'Inappropriate username' },
  { value: 'cheating', label: 'Suspected cheating' },
  { value: 'other', label: 'Other' },
] as const;

export default function ReportModal({
  roomId,
  reporterPlayerId,
  target,
  onClose,
}: ReportModalProps) {
  const [reason, setReason] = useState<(typeof REASONS)[number]['value']>('harassment');
  const [details, setDetails] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');

  if (!target) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      const res = await fetch('/api/reports', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          roomId,
          reporterPlayerId,
          targetPlayerId: target.targetPlayerId,
          ...(target.messageId ? { messageId: target.messageId } : {}),
          reason,
          ...(details.trim() ? { details: details.trim() } : {}),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Could not submit report');
        return;
      }
      setSent(true);
    } catch {
      setError('Network error submitting report');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-2xl bg-[#1A1A1A] border border-[#2A2A2A] p-6 space-y-4 shadow-2xl">
        <div className="flex items-center justify-between">
          <h3 className="font-mono text-base font-bold text-white flex items-center gap-2">
            <Flag className="w-4 h-4 text-rose-400" />
            Report {target.targetUsername}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {sent ? (
          <div className="space-y-4 py-3 text-center">
            <CheckCircle2 className="w-10 h-10 text-emerald-400 mx-auto" />
            <p className="font-mono text-sm font-bold text-white">Report sent</p>
            <p className="font-mono text-xs text-slate-400">
              Thank you for helping keep TypeRace welcoming.
            </p>
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-mono text-xs font-bold cursor-pointer"
            >
              Close
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            {target.messagePreview && (
              <div className="p-3 rounded-xl bg-[#121212] border border-[#262626] font-mono text-xs text-slate-300 break-words">
                &ldquo;{target.messagePreview}&rdquo;
              </div>
            )}

            <div className="space-y-1.5">
              <label className="block font-mono text-xs text-slate-400 uppercase">Reason</label>
              <select
                value={reason}
                onChange={(e) => setReason(e.target.value as typeof reason)}
                className="w-full px-3 py-2.5 rounded-xl bg-[#121212] border border-[#2A2A2A] text-white font-mono text-xs"
              >
                {REASONS.map((r) => (
                  <option key={r.value} value={r.value}>
                    {r.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="block font-mono text-xs text-slate-400 uppercase">
                Details (optional, max 300 chars)
              </label>
              <textarea
                value={details}
                onChange={(e) => setDetails(e.target.value)}
                maxLength={300}
                rows={3}
                placeholder="Add helpful context..."
                className="w-full px-3 py-2.5 rounded-xl bg-[#121212] border border-[#2A2A2A] text-white font-mono text-xs resize-none"
              />
            </div>

            {error && <p className="font-mono text-xs text-red-400">{error}</p>}

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl border border-[#2A2A2A] text-slate-300 font-mono text-xs cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="px-5 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-mono text-xs font-bold disabled:opacity-50 cursor-pointer"
              >
                {submitting ? 'Sending...' : 'Submit Report'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

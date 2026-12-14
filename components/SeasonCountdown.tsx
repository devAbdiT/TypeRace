'use client';

import { useEffect, useState } from 'react';
import { Clock } from 'lucide-react';

function formatTimeLeft(endsAtIso: string): string {
  const diff = Math.max(0, new Date(endsAtIso).getTime() - Date.now());
  const totalMin = Math.floor(diff / 60000);
  const days = Math.floor(totalMin / (60 * 24));
  const hours = Math.floor((totalMin % (60 * 24)) / 60);
  const mins = totalMin % 60;
  return `${days}d ${hours}h ${mins}m`;
}

export default function SeasonCountdown({ endsAtIso }: { endsAtIso: string }) {
  const [label, setLabel] = useState(() => formatTimeLeft(endsAtIso));
  const [localEnd, setLocalEnd] = useState('');

  useEffect(() => {
    const t = setTimeout(() => {
      setLocalEnd(new Date(endsAtIso).toLocaleString());
    }, 0);
    const id = setInterval(() => {
      setLabel(formatTimeLeft(endsAtIso));
    }, 30_000);
    return () => {
      clearTimeout(t);
      clearInterval(id);
    };
  }, [endsAtIso]);

  return (
    <span
      title={localEnd ? `Ends at ${localEnd} (your local time)` : undefined}
      className="px-3 py-1.5 rounded-full bg-[#121212] border border-[#2A2A2A] font-mono text-xs text-amber-300 inline-flex items-center gap-1.5"
    >
      <Clock className="w-3.5 h-3.5" />
      ends in {label}
    </span>
  );
}

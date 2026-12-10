'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useSession } from 'next-auth/react';
import { usernameSchema, isReservedUsername } from '@/lib/validation';
import { trackSignupCompleted } from '@/lib/analytics';
import { CheckCircle2, XCircle, Loader2, Sparkles } from 'lucide-react';

export default function OnboardingForm() {
  const router = useRouter();
  const { update } = useSession();

  const [username, setUsername] = useState('');
  const [status, setStatus] = useState<'idle' | 'checking' | 'available' | 'unavailable'>('idle');
  const [feedback, setFeedback] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleUsernameChange = (value: string) => {
    setUsername(value);
    const trimmed = value.trim();

    if (!trimmed) {
      setStatus('idle');
      setFeedback('');
      return;
    }

    const parsed = usernameSchema.safeParse(trimmed);
    if (!parsed.success) {
      setStatus('unavailable');
      setFeedback(parsed.error.issues[0]?.message || 'Invalid username');
      return;
    }

    if (isReservedUsername(trimmed)) {
      setStatus('unavailable');
      setFeedback('This username is reserved');
      return;
    }

    setStatus('checking');
    setFeedback('Checking availability...');
  };

  // Debounced server availability check (setState only in async callbacks)
  useEffect(() => {
    const trimmed = username.trim();
    if (!trimmed || !usernameSchema.safeParse(trimmed).success || isReservedUsername(trimmed)) {
      return;
    }

    let cancelled = false;
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(
          `/api/username-available?username=${encodeURIComponent(trimmed)}`
        );
        const data = await res.json();
        if (cancelled) return;

        if (data.available) {
          setStatus('available');
          setFeedback('Username is available!');
        } else {
          setStatus('unavailable');
          setFeedback(data.reason || 'Username is not available');
        }
      } catch {
        if (!cancelled) {
          setStatus('unavailable');
          setFeedback('Could not verify availability');
        }
      }
    }, 350);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [username]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (status !== 'available' || isSubmitting) return;

    setIsSubmitting(true);
    try {
      const res = await fetch('/api/user/username', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: username.trim() }),
      });
      const data = await res.json();

      if (!res.ok) {
        setStatus('unavailable');
        setFeedback(data.error || 'Failed to claim username');
        return;
      }

      // Refresh NextAuth session so username is immediately available client-side
      trackSignupCompleted();
      await update();
      router.push('/');
      router.refresh();
    } catch {
      setStatus('unavailable');
      setFeedback('Network error. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <div>
        <label
          htmlFor="username-input"
          className="block font-mono text-xs uppercase tracking-wider text-slate-400 mb-2"
        >
          Choose Your Racer Handle
        </label>
        <input
          id="username-input"
          type="text"
          value={username}
          onChange={(e) => handleUsernameChange(e.target.value)}
          placeholder="e.g. SpeedTypist_99"
          maxLength={16}
          autoFocus
          className="w-full px-4 py-3.5 rounded-xl bg-[#0F0F0F] border border-[#2A2A2A] focus:border-blue-500 focus:outline-none font-mono text-white placeholder:text-slate-600 transition-colors"
        />

        {status !== 'idle' && (
          <div
            className={`mt-2.5 flex items-center gap-2 font-mono text-xs ${
              status === 'available'
                ? 'text-emerald-400'
                : status === 'checking'
                  ? 'text-slate-400'
                  : 'text-rose-400'
            }`}
          >
            {status === 'checking' && <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />}
            {status === 'available' && <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />}
            {status === 'unavailable' && <XCircle className="w-3.5 h-3.5 shrink-0" />}
            <span>{feedback}</span>
          </div>
        )}
      </div>

      <button
        type="submit"
        disabled={status !== 'available' || isSubmitting}
        className="w-full flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold font-mono text-sm shadow-lg shadow-blue-500/20 active:scale-[0.98] transition-all disabled:opacity-50 disabled:cursor-not-allowed"
      >
        {isSubmitting ? (
          <Loader2 className="w-4 h-4 animate-spin" />
        ) : (
          <Sparkles className="w-4 h-4" />
        )}
        Claim Handle & Start Racing
      </button>
    </form>
  );
}

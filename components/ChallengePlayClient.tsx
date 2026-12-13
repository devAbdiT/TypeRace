'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import confetti from 'canvas-confetti';
import TypingBox from '@/components/TypingBox';
import type { ChallengeLeaderboardRow } from '@/lib/challenges';
import { usernameSchema } from '@/lib/validation';
import { Swords, Trophy, Play, RotateCcw, Clock, AlertCircle, Send } from 'lucide-react';

interface ChallengePlayClientProps {
  code: string;
  creatorName: string;
  creatorTier: { name: string; color: string; icon: string };
  targetWpm: number;
  targetAccuracy: number;
  mode: string;
  daysLeft: number;
  paragraphPreview: string;
  isAuthenticated: boolean;
  isCreator: boolean;
  initialLeaderboard: ChallengeLeaderboardRow[];
}

export default function ChallengePlayClient({
  code,
  creatorName,
  creatorTier,
  targetWpm,
  targetAccuracy,
  mode,
  daysLeft,
  paragraphPreview,
  isAuthenticated,
  isCreator,
  initialLeaderboard,
}: ChallengePlayClientProps) {
  const router = useRouter();
  const [guestName, setGuestName] = useState('');
  const [nameError, setNameError] = useState('');
  const [attemptId, setAttemptId] = useState<string | null>(null);
  const [activeParagraph, setActiveParagraph] = useState<string | null>(null);
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState('');
  const [leaderboard, setLeaderboard] = useState<ChallengeLeaderboardRow[]>(initialLeaderboard);
  const [result, setResult] = useState<{
    attemptId: string;
    wpm: number;
    accuracy: number;
    timeTaken: number;
    beatTarget: boolean;
    diff: number;
    isCreatorPractice: boolean;
  } | null>(null);
  const [challengingBack, setChallengingBack] = useState(false);

  const handleStart = async () => {
    setNameError('');
    setError('');

    if (!isAuthenticated) {
      const parsed = usernameSchema.safeParse(guestName.trim());
      if (!parsed.success) {
        setNameError(parsed.error.issues[0]?.message || 'Enter a valid name (2-16 chars)');
        return;
      }
    }

    setStarting(true);
    try {
      const res = await fetch(`/api/challenges/${code}/start`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(isAuthenticated ? {} : { guestName: guestName.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        if (data.fields?.guestName) setNameError(data.fields.guestName);
        else setError(data.error || 'Could not start challenge');
        return;
      }

      setResult(null);
      setAttemptId(data.attemptId);
      setActiveParagraph(data.paragraph);
    } catch {
      setError('Network error starting challenge');
    } finally {
      setStarting(false);
    }
  };

  const handleFinish = async (finalWpm: number, errors: number) => {
    if (!attemptId) return;
    setError('');
    try {
      const res = await fetch(`/api/challenges/${code}/finish`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ attemptId, errors, wpm: finalWpm }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Result could not be verified');
        setAttemptId(null);
        setActiveParagraph(null);
        return;
      }

      if (data.beatTarget) {
        confetti({ particleCount: 120, spread: 80, origin: { y: 0.55 } });
      }

      setResult({
        attemptId: data.attemptId,
        wpm: data.wpm,
        accuracy: data.accuracy,
        timeTaken: data.timeTaken,
        beatTarget: data.beatTarget,
        diff: data.diff,
        isCreatorPractice: data.isCreatorPractice,
      });
      if (Array.isArray(data.leaderboard)) {
        setLeaderboard(data.leaderboard);
      }
      setAttemptId(null);
      setActiveParagraph(null);
    } catch {
      setError('Failed to submit challenge result');
    }
  };

  const handleChallengeBack = async () => {
    if (!result || !isAuthenticated || challengingBack) return;
    setChallengingBack(true);
    try {
      const res = await fetch('/api/challenges', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ attemptId: result.attemptId }),
      });
      const data = await res.json();
      if (res.ok && data.url) {
        router.push(data.url);
      } else {
        setError(data.error || 'Could not create return challenge');
      }
    } catch {
      setError('Failed to create return challenge');
    } finally {
      setChallengingBack(false);
    }
  };

  return (
    <div className="w-full max-w-3xl z-10 space-y-6 pb-12">
      {/* Target Banner */}
      <div className="rounded-2xl bg-[#1A1A1A] border border-[#2A2A2A] p-6 shadow-2xl space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-blue-500/15 border border-blue-500/30 text-blue-400">
              <Swords className="w-6 h-6" />
            </div>
            <div>
              <p className="font-mono text-xs uppercase tracking-wider text-slate-400">
                1v1 Async Challenge · {mode}
              </p>
              <h1 className="text-xl sm:text-2xl font-extrabold text-white">
                Beat <span className="text-blue-400">{creatorName}</span>&apos;s {targetWpm} WPM
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="px-3 py-1 rounded-full bg-[#121212] border border-[#2A2A2A] font-mono text-xs text-slate-300">
              {creatorTier.icon} {creatorTier.name}
            </span>
            <span className="px-3 py-1 rounded-full bg-[#121212] border border-[#2A2A2A] font-mono text-xs text-slate-400 inline-flex items-center gap-1">
              <Clock className="w-3.5 h-3.5" /> {daysLeft}d left
            </span>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-3 pt-1 font-mono text-center">
          <div className="p-3 rounded-xl bg-[#121212] border border-[#242424]">
            <div className="text-[11px] text-slate-500 uppercase">Target Speed</div>
            <div className="text-lg font-black text-blue-400">{targetWpm} WPM</div>
          </div>
          <div className="p-3 rounded-xl bg-[#121212] border border-[#242424]">
            <div className="text-[11px] text-slate-500 uppercase">Target Accuracy</div>
            <div className="text-lg font-black text-green-400">{targetAccuracy.toFixed(1)}%</div>
          </div>
          <div className="p-3 rounded-xl bg-[#121212] border border-[#242424]">
            <div className="text-[11px] text-slate-500 uppercase">Length</div>
            <div className="text-lg font-black text-slate-200">{paragraphPreview.length} chars</div>
          </div>
        </div>

        {isCreator && (
          <p className="text-xs font-mono text-amber-400 bg-amber-500/10 border border-amber-500/20 rounded-xl px-3 py-2">
            You created this challenge — your runs count as practice and won&apos;t appear on the challenger leaderboard.
          </p>
        )}
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-red-950/50 border border-red-500/50 text-red-200 font-mono text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Active Typing Box */}
      {activeParagraph && attemptId ? (
        <TypingBox
          key={attemptId}
          paragraph={activeParagraph}
          mode={mode}
          disabled={false}
          onProgress={() => {}}
          onFinish={(wpm, errors) => handleFinish(wpm, errors)}
        />
      ) : result ? (
        /* Result Screen */
        <div
          className={`rounded-2xl p-6 border shadow-xl space-y-5 ${
            result.beatTarget
              ? 'bg-emerald-950/25 border-emerald-500/40'
              : 'bg-[#1A1A1A] border-[#2A2A2A]'
          }`}
        >
          <div className="space-y-1">
            <p className="font-mono text-xs uppercase tracking-wider text-slate-400">
              Challenge Complete
            </p>
            <h2 className="text-2xl font-black text-white">
              {result.beatTarget
                ? `You beat ${creatorName} by ${result.diff} WPM!`
                : result.diff === 0
                  ? `Tied with ${creatorName} at ${result.wpm} WPM!`
                  : `You are ${Math.abs(result.diff)} WPM short — try again!`}
            </h2>
            <p className="font-mono text-sm text-slate-300">
              {result.wpm} WPM · {result.accuracy.toFixed(1)}% accuracy · {result.timeTaken}s
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={handleStart}
              disabled={starting}
              className="min-h-[48px] px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-mono text-sm font-bold inline-flex items-center gap-2 transition-colors cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" /> Play Again
            </button>

            {isAuthenticated && !result.isCreatorPractice && (
              <button
                type="button"
                onClick={handleChallengeBack}
                disabled={challengingBack}
                className="min-h-[48px] px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-mono text-sm font-bold inline-flex items-center gap-2 transition-colors cursor-pointer"
              >
                <Send className="w-4 h-4" />
                {challengingBack ? 'Creating...' : 'Challenge Back'}
              </button>
            )}

            <Link
              href="/"
              className="min-h-[48px] px-5 py-2.5 rounded-xl border border-[#2A2A2A] bg-[#121212] hover:bg-neutral-800 text-slate-200 font-mono text-sm font-semibold inline-flex items-center gap-2 transition-colors"
            >
              Back to Lobby
            </Link>
          </div>
        </div>
      ) : (
        /* Pre-start Lobby */
        <div className="rounded-2xl bg-[#1A1A1A] border border-[#2A2A2A] p-6 space-y-4 shadow-xl">
          <p className="font-mono text-sm text-slate-400 leading-relaxed line-clamp-2">
            &ldquo;{paragraphPreview}&rdquo;
          </p>

          {!isAuthenticated && (
            <div className="space-y-1.5">
              <label className="block font-mono text-xs uppercase tracking-wider text-slate-400">
                Your Display Name (Guest)
              </label>
              <input
                type="text"
                value={guestName}
                onChange={(e) => {
                  setGuestName(e.target.value);
                  setNameError('');
                }}
                placeholder="e.g., SpeedRacer"
                maxLength={16}
                className="w-full px-4 py-3 rounded-xl bg-[#121212] border border-[#2A2A2A] focus:border-blue-500 focus:outline-none text-white font-mono text-sm"
              />
              {nameError && <p className="text-xs font-mono text-red-400">{nameError}</p>}
            </div>
          )}

          <button
            type="button"
            onClick={handleStart}
            disabled={starting}
            className="w-full min-h-[48px] px-6 py-3.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-mono text-base font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-50"
          >
            <Play className="w-5 h-5 fill-white" />
            {starting ? 'Starting...' : 'Accept Challenge'}
          </button>
        </div>
      )}

      {/* Top 5 Attempts Leaderboard */}
      <div className="rounded-2xl bg-[#1A1A1A] border border-[#2A2A2A] p-6 space-y-4">
        <div className="flex items-center gap-2 font-mono text-sm font-bold text-white">
          <Trophy className="w-4 h-4 text-amber-400" />
          Top Challengers
        </div>

        {leaderboard.length === 0 ? (
          <p className="text-xs font-mono text-slate-500">
            No completed attempts yet. Be the first to beat {creatorName}!
          </p>
        ) : (
          <div className="space-y-2">
            {leaderboard.map((row, idx) => (
              <div
                key={row.attemptId}
                className="flex items-center justify-between px-4 py-2.5 rounded-xl bg-[#121212] border border-[#242424] font-mono text-xs"
              >
                <div className="flex items-center gap-3">
                  <span className="text-slate-500 font-bold w-5">#{idx + 1}</span>
                  <span className="text-white font-semibold">{row.displayName}</span>
                  {row.beatTarget && (
                    <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 text-[10px]">
                      BEAT TARGET
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-4">
                  <span className="text-blue-400 font-bold">{row.wpm} WPM</span>
                  <span className="text-slate-400">{row.accuracy.toFixed(1)}%</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

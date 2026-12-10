'use client';

import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import confetti from 'canvas-confetti';
import TypingBox from '@/components/TypingBox';
import DailyStreakCard from '@/components/DailyStreakCard';
import { useMutedPreference } from '@/components/MuteButton';
import { useGhostRace } from '@/hooks/useGhostRace';
import { getMsUntilNextChallenge } from '@/lib/daily';
import type { Difficulty } from '@/lib/paragraphs';
import { trackDailyCompleted } from '@/lib/analytics';
import {
  Calendar,
  Clock,
  Play,
  Trophy,
  Share2,
  Check,
  Lock,
  Sparkles,
  AlertCircle,
  Loader2,
} from 'lucide-react';

export interface DailyLeaderboardEntry {
  id: string;
  rank: number;
  userId: string;
  username: string;
  image: string | null;
  wpm: number;
  accuracy: number;
  timeTaken: number;
  createdAt: string;
}

export interface DailyScoreSummary {
  wpm: number;
  accuracy: number;
  timeTaken: number;
  rank: number | null;
}

interface DailyChallengeClientProps {
  todayKey: string;
  yesterdayKey: string;
  paragraph: string;
  difficulty: Difficulty;
  isAuthenticated: boolean;
  currentUserId: string | null;
  initialUserScore: DailyScoreSummary | null;
  initialStreak: {
    currentStreak: number;
    longestStreak: number;
    completedDates: string[];
  };
  initialTodayLeaderboard: {
    entries: DailyLeaderboardEntry[];
    currentUserEntry: DailyLeaderboardEntry | null;
  };
}

function formatCountdown(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  return `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
}

const DIFFICULTY_BADGE: Record<Difficulty, string> = {
  easy: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
  medium: 'bg-amber-500/15 text-amber-400 border-amber-500/30',
  hard: 'bg-rose-500/15 text-rose-400 border-rose-500/30',
};

export default function DailyChallengeClient({
  todayKey,
  yesterdayKey,
  paragraph,
  difficulty,
  isAuthenticated,
  currentUserId,
  initialUserScore,
  initialStreak,
  initialTodayLeaderboard,
}: DailyChallengeClientProps) {
  const [muted] = useMutedPreference();
  const [countdownText, setCountdownText] = useState('--:--:--');

  const [userScore, setUserScore] = useState<DailyScoreSummary | null>(initialUserScore);
  const [practiceScore, setPracticeScore] = useState<DailyScoreSummary | null>(null);
  const [streak, setStreak] = useState(initialStreak);

  const [isPlaying, setIsPlaying] = useState(false);
  const [raceGhostEnabled, setRaceGhostEnabled] = useState(false);
  const [isStarting, setIsStarting] = useState(false);

  const { ghost, deltaSec, updatePlayerCursor } = useGhostRace({
    enabled: raceGhostEnabled && isAuthenticated,
    paragraph,
    isRacing: isPlaying,
  });
  const [activeAttemptDate, setActiveAttemptDate] = useState(todayKey);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);

  // Leaderboard tab state
  const [activeTab, setActiveTab] = useState<'today' | 'yesterday'>('today');
  const [leaderboard, setLeaderboard] = useState(initialTodayLeaderboard);
  const [loadingBoard, setLoadingBoard] = useState(false);

  // Live UTC midnight countdown
  useEffect(() => {
    const updateClock = () => {
      setCountdownText(formatCountdown(getMsUntilNextChallenge()));
    };
    updateClock();
    const id = setInterval(updateClock, 1000);
    return () => clearInterval(id);
  }, []);

  const fetchLeaderboard = useCallback(async (date: string) => {
    setLoadingBoard(true);
    try {
      const res = await fetch(`/api/daily/leaderboard?date=${encodeURIComponent(date)}`);
      const data = await res.json();
      if (res.ok) {
        setLeaderboard({
          entries: data.entries || [],
          currentUserEntry: data.currentUserEntry || null,
        });
      }
    } catch (err) {
      console.error('Failed to fetch daily leaderboard:', err);
    } finally {
      setLoadingBoard(false);
    }
  }, []);

  const handleTabChange = (tab: 'today' | 'yesterday') => {
    setActiveTab(tab);
    fetchLeaderboard(tab === 'today' ? todayKey : yesterdayKey);
  };

  const handleStart = async () => {
    setError('');

    // Guests can practice locally without creating a server DailyAttempt
    if (!isAuthenticated) {
      setPracticeScore(null);
      setIsPlaying(true);
      return;
    }

    setIsStarting(true);
    try {
      const res = await fetch('/api/daily/start', { method: 'POST' });
      const data = await res.json();

      if (!res.ok) {
        setError(data.error || 'Could not start daily challenge');
        return;
      }

      setActiveAttemptDate(data.date || todayKey);
      setIsPlaying(true);
    } catch {
      setError('Network error starting daily challenge');
    } finally {
      setIsStarting(false);
    }
  };

  const handleFinish = useCallback(
    async (finalWpm: number, errors: number, timeTaken: number) => {
      setIsPlaying(false);

      // Guest practice mode: show local result only
      if (!isAuthenticated) {
        const acc =
          paragraph.length > 0
            ? Number((((paragraph.length - errors) / paragraph.length) * 100).toFixed(1))
            : 100;
        setPracticeScore({
          wpm: finalWpm,
          accuracy: acc,
          timeTaken,
          rank: null,
        });
        return;
      }

      try {
        const res = await fetch('/api/daily/submit', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            date: activeAttemptDate,
            errors,
            wpm: finalWpm,
          }),
        });
        const data = await res.json();

        if (!res.ok) {
          setError(data.error || 'Could not submit official daily score');
          return;
        }

        confetti({ particleCount: 120, spread: 80, origin: { y: 0.55 } });
        trackDailyCompleted(data.score.wpm);

        setUserScore({
          wpm: data.score.wpm,
          accuracy: data.score.accuracy,
          timeTaken: data.score.timeTaken,
          rank: data.rank,
        });

        setStreak((prev) => ({
          currentStreak: data.currentStreak,
          longestStreak: data.longestStreak,
          completedDates: prev.completedDates.includes(activeAttemptDate)
            ? prev.completedDates
            : [...prev.completedDates, activeAttemptDate],
        }));

        // Refresh Today leaderboard so the user's new rank appears immediately
        setActiveTab('today');
        await fetchLeaderboard(todayKey);
      } catch {
        setError('Failed to submit daily score');
      }
    },
    [isAuthenticated, paragraph.length, activeAttemptDate, fetchLeaderboard, todayKey]
  );

  const handleShare = () => {
    if (!userScore) return;
    const shareText = `TypeRace Daily ${todayKey} | ${userScore.wpm} WPM | ${Math.round(userScore.accuracy)}% | Streak ${streak.currentStreak} ${window.location.origin}/daily`;
    navigator.clipboard.writeText(shareText).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    });
  };

  return (
    <div className="w-full max-w-4xl space-y-6 z-10 pb-16">
      {/* Daily Header Card */}
      <section className="p-6 rounded-2xl bg-[#1A1A1A] border border-[#2A2A2A] shadow-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2.5 flex-wrap">
            <span className="inline-flex items-center gap-1.5 font-mono text-xs text-blue-400 font-semibold">
              <Calendar className="w-3.5 h-3.5" />
              {todayKey} (UTC)
            </span>
            <span
              className={`px-2 py-0.5 text-[10px] font-mono font-bold uppercase rounded-full border ${DIFFICULTY_BADGE[difficulty]}`}
            >
              {difficulty}
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold font-mono text-white">
            Daily Typing Challenge
          </h1>
          <p className="text-xs sm:text-sm text-slate-400">
            One paragraph a day, identical for everyone worldwide. Protect your streak!
          </p>
        </div>

        <div className="px-4 py-3 rounded-xl bg-[#141414] border border-[#2A2A2A] font-mono text-right shrink-0">
          <p className="text-[10px] uppercase tracking-wider text-slate-500 flex items-center sm:justify-end gap-1">
            <Clock className="w-3 h-3 text-blue-400" /> Next challenge in
          </p>
          <p className="text-lg sm:text-xl font-black text-blue-400 tracking-wider mt-0.5">
            {countdownText}
          </p>
        </div>
      </section>

      {/* Streak UI (authenticated users) */}
      {isAuthenticated && (
        <DailyStreakCard
          currentStreak={streak.currentStreak}
          longestStreak={streak.longestStreak}
          completedDates={streak.completedDates}
          todayKey={todayKey}
        />
      )}

      {/* Guest Info Banner */}
      {!isAuthenticated && (
        <div className="p-4 rounded-2xl bg-blue-950/30 border border-blue-500/30 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <Lock className="w-5 h-5 text-blue-400 shrink-0 mt-0.5" />
            <div className="font-mono text-xs space-y-0.5">
              <p className="font-bold text-blue-200">
                Sign in to submit an official score and build your streak
              </p>
              <p className="text-slate-400">
                You can practice today&apos;s paragraph as a guest, but guest runs are not saved to the daily leaderboard.
              </p>
            </div>
          </div>
          <Link
            href="/signin?callbackUrl=/daily"
            className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-mono text-xs font-bold shrink-0 transition-all"
          >
            Sign in
          </Link>
        </div>
      )}

      {/* Error Alert */}
      {error && (
        <div
          role="alert"
          className="p-4 rounded-xl bg-rose-950/60 border border-rose-500/50 text-rose-200 font-mono text-xs flex items-center gap-2.5"
        >
          <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Main Challenge Area */}
      {userScore ? (
        /* Already Completed Today */
        <section className="p-6 sm:p-8 rounded-2xl bg-[#1A1A1A] border border-emerald-500/30 shadow-2xl space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 font-mono text-xs font-bold">
                <Sparkles className="w-3.5 h-3.5" /> Completed Today
              </span>
              <h2 className="text-xl font-bold font-mono text-white pt-1">
                Your Official Daily Result
              </h2>
            </div>

            <button
              type="button"
              onClick={handleShare}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-mono text-xs font-bold shadow-lg shadow-blue-500/20 transition-all active:scale-[0.98]"
            >
              {copied ? <Check className="w-4 h-4" /> : <Share2 className="w-4 h-4" />}
              {copied ? 'Copied!' : 'Share Result'}
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 font-mono">
            <div className="p-4 rounded-xl bg-[#141414] border border-[#2A2A2A]">
              <p className="text-[11px] uppercase text-slate-400">WPM</p>
              <p className="text-2xl font-black text-blue-400 mt-1">{userScore.wpm}</p>
            </div>
            <div className="p-4 rounded-xl bg-[#141414] border border-[#2A2A2A]">
              <p className="text-[11px] uppercase text-slate-400">Accuracy</p>
              <p className="text-2xl font-black text-emerald-400 mt-1">
                {userScore.accuracy.toFixed(1)}%
              </p>
            </div>
            <div className="p-4 rounded-xl bg-[#141414] border border-[#2A2A2A]">
              <p className="text-[11px] uppercase text-slate-400">Time</p>
              <p className="text-2xl font-black text-slate-200 mt-1">
                {userScore.timeTaken.toFixed(1)}s
              </p>
            </div>
            <div className="p-4 rounded-xl bg-[#141414] border border-[#2A2A2A]">
              <p className="text-[11px] uppercase text-slate-400">Daily Rank</p>
              <p className="text-2xl font-black text-amber-400 mt-1">
                {userScore.rank ? `#${userScore.rank}` : '—'}
              </p>
            </div>
          </div>
        </section>
      ) : isPlaying ? (
        /* Active Solo TypingBox Run */
        <section className="space-y-4">
          {ghost && (
            <div className="p-4 rounded-2xl bg-[#1A1A1A] border border-dashed border-purple-500/40 space-y-2">
              <div className="flex items-center justify-between font-mono text-xs">
                <span className="text-purple-300 font-bold">
                  👻 {ghost.name} ({ghost.wpm} WPM)
                </span>
                {deltaSec !== null && (
                  <span
                    className={
                      deltaSec >= 0 ? 'text-emerald-400 font-bold' : 'text-rose-400 font-bold'
                    }
                  >
                    {deltaSec >= 0
                      ? `You are ${deltaSec.toFixed(1)}s ahead of your ghost`
                      : `You are ${Math.abs(deltaSec).toFixed(1)}s behind your ghost`}
                  </span>
                )}
              </div>
              <div className="w-full h-2 bg-[#0F0F0F] rounded-full overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-purple-500 to-fuchsia-400 opacity-75"
                  style={{ width: `${Math.min(100, Math.max(0, ghost.progress))}%` }}
                />
              </div>
            </div>
          )}

          <TypingBox
            paragraph={paragraph}
            disabled={false}
            muted={muted}
            onProgress={() => {}}
            onCursorChange={updatePlayerCursor}
            onFinish={handleFinish}
          />
        </section>
      ) : (
        /* Ready to Start (or Guest Practice Result) */
        <section className="p-8 rounded-2xl bg-[#1A1A1A] border border-[#2A2A2A] shadow-2xl text-center space-y-5">
          {practiceScore ? (
            <div className="space-y-3 pb-2">
              <p className="font-mono text-xs uppercase tracking-wider text-amber-400 font-bold">
                Guest Practice Complete (Not Saved)
              </p>
              <div className="flex justify-center gap-6 font-mono">
                <div>
                  <span className="text-2xl font-black text-blue-400">{practiceScore.wpm}</span>
                  <span className="text-xs text-slate-400 ml-1">WPM</span>
                </div>
                <div>
                  <span className="text-2xl font-black text-emerald-400">
                    {practiceScore.accuracy}%
                  </span>
                  <span className="text-xs text-slate-400 ml-1">ACC</span>
                </div>
                <div>
                  <span className="text-2xl font-black text-slate-200">
                    {practiceScore.timeTaken}s
                  </span>
                </div>
              </div>
            </div>
          ) : (
            <p className="font-mono text-sm text-slate-300 max-w-lg mx-auto">
              {isAuthenticated
                ? 'You have one official attempt per day. Your timer starts as soon as you click Start.'
                : 'Try today\'s paragraph in practice mode, or sign in above to record an official score.'}
            </p>
          )}

          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={handleStart}
              disabled={isStarting}
              className="inline-flex items-center gap-2.5 px-8 py-4 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold font-mono text-base shadow-lg shadow-blue-500/25 active:scale-[0.98] transition-all disabled:opacity-60"
            >
              {isStarting ? (
                <Loader2 className="w-5 h-5 animate-spin" />
              ) : (
                <Play className="w-5 h-5 fill-white" />
              )}
              {isAuthenticated
                ? 'Start Daily Challenge'
                : practiceScore
                  ? 'Practice Again'
                  : 'Practice Daily Paragraph'}
            </button>

            {isAuthenticated && (
              <button
                type="button"
                onClick={() => setRaceGhostEnabled((v) => !v)}
                className={`inline-flex items-center gap-2 px-5 py-4 rounded-xl border font-mono text-xs font-bold transition-all ${
                  raceGhostEnabled
                    ? 'bg-purple-600/25 border-purple-500 text-purple-200'
                    : 'bg-[#141414] border-[#2A2A2A] text-slate-300 hover:border-purple-500/40'
                }`}
              >
                👻 {raceGhostEnabled ? 'Ghost Enabled' : 'Race your best'}
              </button>
            )}
          </div>
        </section>
      )}

      {/* Daily Leaderboard with Today / Yesterday Tabs */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h2 className="font-mono text-sm uppercase tracking-wider text-slate-300 font-bold flex items-center gap-2">
            <Trophy className="w-4 h-4 text-amber-400" />
            Daily Leaderboard
          </h2>

          <div className="inline-flex p-1 rounded-xl bg-[#1A1A1A] border border-[#2A2A2A] font-mono text-xs">
            <button
              type="button"
              onClick={() => handleTabChange('today')}
              className={`px-4 py-1.5 rounded-lg transition-all ${
                activeTab === 'today'
                  ? 'bg-blue-600 text-white font-bold'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Today ({todayKey})
            </button>
            <button
              type="button"
              onClick={() => handleTabChange('yesterday')}
              className={`px-4 py-1.5 rounded-lg transition-all ${
                activeTab === 'yesterday'
                  ? 'bg-blue-600 text-white font-bold'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Yesterday
            </button>
          </div>
        </div>

        {/* If current user is ranked outside top 50, highlight their rank above table */}
        {leaderboard.currentUserEntry && leaderboard.currentUserEntry.rank > 50 && (
          <div className="p-3.5 rounded-xl bg-blue-950/30 border border-blue-500/40 font-mono text-xs flex items-center justify-between">
            <span className="text-blue-200">
              Your rank: <strong className="text-white">#{leaderboard.currentUserEntry.rank}</strong>
            </span>
            <span className="text-slate-300">
              <strong className="text-blue-400">{leaderboard.currentUserEntry.wpm} WPM</strong> ·{' '}
              {leaderboard.currentUserEntry.accuracy.toFixed(1)}%
            </span>
          </div>
        )}

        <div className="overflow-hidden rounded-2xl border border-[#2A2A2A] bg-[#1A1A1A]">
          {loadingBoard ? (
            <div className="p-8 text-center font-mono text-xs text-slate-400 flex items-center justify-center gap-2">
              <Loader2 className="w-4 h-4 animate-spin text-blue-400" />
              Loading leaderboard...
            </div>
          ) : leaderboard.entries.length === 0 ? (
            <div className="p-8 text-center font-mono text-sm text-slate-400">
              No official scores recorded for {activeTab === 'today' ? 'today' : 'yesterday'} yet.
            </div>
          ) : (
            <table className="w-full text-left border-collapse font-mono text-sm">
              <thead>
                <tr className="border-b border-[#2A2A2A] bg-[#141414] text-xs uppercase tracking-wider text-slate-400">
                  <th className="py-3 px-4">Rank</th>
                  <th className="py-3 px-4">Player</th>
                  <th className="py-3 px-4 text-right">WPM</th>
                  <th className="py-3 px-4 text-right">Accuracy</th>
                  <th className="py-3 px-4 text-right hidden sm:table-cell">Time</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#2A2A2A]">
                {leaderboard.entries.map((entry) => {
                  const isMe = currentUserId !== null && entry.userId === currentUserId;
                  return (
                    <tr
                      key={entry.id}
                      className={`transition-colors ${
                        isMe
                          ? 'bg-blue-950/35 border-l-2 border-l-blue-500'
                          : 'hover:bg-[#222222]'
                      }`}
                    >
                      <td className="py-3.5 px-4 font-bold">
                        {entry.rank === 1
                          ? '🥇 1st'
                          : entry.rank === 2
                            ? '🥈 2nd'
                            : entry.rank === 3
                              ? '🥉 3rd'
                              : `#${entry.rank}`}
                      </td>
                      <td className="py-3.5 px-4">
                        <Link
                          href={`/profile/${encodeURIComponent(entry.username)}`}
                          className="font-semibold text-slate-100 hover:text-blue-400 transition-colors"
                        >
                          @{entry.username}
                        </Link>
                        {isMe && (
                          <span className="ml-2 text-xs text-blue-400 font-normal">(you)</span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-right font-bold text-blue-400">
                        {entry.wpm}
                      </td>
                      <td className="py-3.5 px-4 text-right text-emerald-400">
                        {entry.accuracy.toFixed(1)}%
                      </td>
                      <td className="py-3.5 px-4 text-right text-slate-400 hidden sm:table-cell">
                        {entry.timeTaken.toFixed(1)}s
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </section>
    </div>
  );
}

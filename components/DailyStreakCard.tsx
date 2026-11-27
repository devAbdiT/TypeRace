import { Flame, Check } from 'lucide-react';
import { getLastNDaysKeys } from '@/lib/daily';

interface DailyStreakCardProps {
  currentStreak: number;
  longestStreak: number;
  completedDates: string[];
  todayKey: string;
}

export default function DailyStreakCard({
  currentStreak,
  longestStreak,
  completedDates,
  todayKey,
}: DailyStreakCardProps) {
  const completedSet = new Set(completedDates);
  const last7Days = getLastNDaysKeys(7, todayKey);

  return (
    <div className="p-4 sm:p-5 rounded-2xl bg-[#1A1A1A] border border-[#2A2A2A] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
      <div className="flex items-center gap-3.5">
        <div
          className={`p-3 rounded-xl border ${
            currentStreak > 0
              ? 'bg-orange-500/15 border-orange-500/40 text-orange-400'
              : 'bg-slate-800/60 border-slate-700 text-slate-500'
          }`}
        >
          <Flame className={`w-6 h-6 ${currentStreak > 0 ? 'fill-orange-400' : ''}`} />
        </div>
        <div>
          <div className="flex items-baseline gap-2">
            <span className="font-mono text-2xl font-black text-white">
              {currentStreak}
            </span>
            <span className="font-mono text-xs uppercase tracking-wider text-slate-400">
              day{currentStreak === 1 ? '' : 's'} streak
            </span>
          </div>
          <p className="font-mono text-[11px] text-slate-500">
            Longest streak: {longestStreak} day{longestStreak === 1 ? '' : 's'}
          </p>
        </div>
      </div>

      {/* 7-day calendar */}
      <div className="flex items-center gap-2 justify-between sm:justify-end">
        {last7Days.map(({ dateKey, dayLabel }) => {
          const done = completedSet.has(dateKey);
          const isToday = dateKey === todayKey;
          return (
            <div key={dateKey} className="flex flex-col items-center gap-1.5">
              <span className="font-mono text-[10px] text-slate-500 uppercase">
                {dayLabel}
              </span>
              <div
                title={dateKey}
                className={`w-7 h-7 rounded-lg flex items-center justify-center border transition-colors ${
                  done
                    ? 'bg-emerald-500/20 border-emerald-500/50 text-emerald-400'
                    : isToday
                      ? 'bg-[#141414] border-blue-500/50 text-slate-600'
                      : 'bg-[#141414] border-[#2A2A2A] text-slate-700'
                }`}
              >
                {done ? (
                  <Check className="w-4 h-4 stroke-[3]" />
                ) : (
                  <span className="w-1.5 h-1.5 rounded-full bg-current" />
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

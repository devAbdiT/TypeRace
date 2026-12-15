import Link from 'next/link';
import { FileText, Hash, Timer, Flame, Languages, ArrowRight } from 'lucide-react';

const MODES = [
  {
    id: 'classic',
    label: 'Classic',
    desc: 'Standard curated paragraphs. Eligible for ranked Elo.',
    icon: FileText,
    color: 'text-blue-400',
  },
  {
    id: 'words',
    label: 'Words',
    desc: 'Sprint through 25 or 50 random common English words.',
    icon: Hash,
    color: 'text-emerald-400',
  },
  {
    id: 'time',
    label: 'Time',
    desc: 'Type as many words as possible in 30s or 60s.',
    icon: Timer,
    color: 'text-amber-400',
  },
  {
    id: 'hard',
    label: 'Hard',
    desc: 'Capitals, numbers, and tricky punctuation under pressure.',
    icon: Flame,
    color: 'text-rose-400',
  },
  {
    id: 'amharic',
    label: 'Amharic',
    desc: 'Ethiopic IME composition with syllable-aware WPM.',
    icon: Languages,
    color: 'text-purple-400',
  },
];

export default function GameModesSection() {
  return (
    <section aria-labelledby="modes-heading" className="py-10 space-y-5">
      <h2 id="modes-heading" className="font-heading text-2xl font-bold text-white">
        Game modes
      </h2>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        {MODES.map((m) => {
          const Icon = m.icon;
          return (
            <div
              key={m.id}
              className="group rounded-2xl bg-[#11151e] border border-[#252e40] hover:border-blue-500/50 hover:shadow-[0_10px_30px_-10px_rgba(59,130,246,0.3)] p-5 flex flex-col justify-between gap-4 transition-all duration-200 hover:-translate-y-1"
            >
              <div className="space-y-2.5">
                <div className="w-10 h-10 rounded-xl bg-[#181e2b] border border-[#252e40] flex items-center justify-center">
                  <Icon className={`w-5 h-5 ${m.color}`} />
                </div>
                <h3 className="font-heading text-lg font-bold text-white">{m.label}</h3>
                <p className="text-xs text-slate-400 leading-relaxed">{m.desc}</p>
              </div>

              <Link
                href={`/play?mode=${m.id}`}
                className="min-h-[44px] px-3.5 rounded-xl bg-[#181e2b] group-hover:bg-blue-600 text-slate-200 group-hover:text-white text-xs font-mono font-bold inline-flex items-center justify-between transition-colors"
              >
                <span>Play</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          );
        })}
      </div>
    </section>
  );
}

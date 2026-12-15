import { ShieldCheck, Trophy, Eye, Swords, Languages, Smartphone } from 'lucide-react';

const FEATURES = [
  {
    title: 'Server-verified scores',
    desc: 'The server owns the clock and validates every run against human typing limits.',
    icon: ShieldCheck,
    color: 'text-emerald-400',
  },
  {
    title: 'Ranked seasons',
    desc: '7-day competitive Elo ladders with soft resets and permanent profile badges.',
    icon: Trophy,
    color: 'text-purple-400',
  },
  {
    title: 'Spectate live',
    desc: 'Watch public races in real time or drop the transparent overlay into OBS.',
    icon: Eye,
    color: 'text-rose-400',
  },
  {
    title: 'Friends and challenges',
    desc: 'Send 1v1 async challenge links anyone can play—even without an account.',
    icon: Swords,
    color: 'text-blue-400',
  },
  {
    title: 'Amharic mode',
    desc: 'Built for Ethiopic IME keyboards with Unicode NFC matching and word-based WPM.',
    icon: Languages,
    color: 'text-amber-400',
  },
  {
    title: 'Works on mobile',
    desc: 'Installable PWA with autocorrect disabled, viewport scrolling, and offline practice.',
    icon: Smartphone,
    color: 'text-teal-400',
  },
];

export default function FeaturesGridSection() {
  return (
    <section aria-labelledby="features-heading" className="py-10 space-y-5">
      <h2 id="features-heading" className="font-heading text-2xl font-bold text-white">
        Built for fair, fast competition
      </h2>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {FEATURES.map((f) => {
          const Icon = f.icon;
          return (
            <div
              key={f.title}
              className="rounded-2xl bg-[#11151e] border border-[#252e40] p-5 space-y-2.5"
            >
              <div className="w-9 h-9 rounded-xl bg-[#181e2b] border border-[#252e40] flex items-center justify-center">
                <Icon className={`w-4 h-4 ${f.color}`} />
              </div>
              <h3 className="font-heading text-base font-bold text-white">{f.title}</h3>
              <p className="text-xs sm:text-sm text-slate-400 leading-relaxed">{f.desc}</p>
            </div>
          );
        })}
      </div>
    </section>
  );
}

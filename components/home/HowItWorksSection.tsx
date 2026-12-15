import { Users, Keyboard, Trophy } from 'lucide-react';

const STEPS = [
  {
    num: '01',
    title: 'Join a race',
    desc: 'Hop into Quick Match with skill-based Elo opponents or open a private room with friends.',
    icon: Users,
    color: 'text-blue-400',
  },
  {
    num: '02',
    title: 'Type fast and accurately',
    desc: 'Every finish is timed on the server and checked against human speed limits—zero fake scores.',
    icon: Keyboard,
    color: 'text-emerald-400',
  },
  {
    num: '03',
    title: 'Climb the ranks',
    desc: 'Earn Bronze-to-Diamond ratings, weekly seasonal badges, daily streaks, and tournament crowns.',
    icon: Trophy,
    color: 'text-amber-400',
  },
];

export default function HowItWorksSection() {
  return (
    <section id="how-it-works" aria-labelledby="how-heading" className="py-10 space-y-5 scroll-mt-20">
      <h2 id="how-heading" className="font-heading text-2xl font-bold text-white">
        How it works
      </h2>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {STEPS.map((step) => {
          const Icon = step.icon;
          return (
            <div
              key={step.num}
              className="rounded-2xl bg-[#11151e] border border-[#252e40] p-6 space-y-3"
            >
              <div className="flex items-center justify-between">
                <div className="w-10 h-10 rounded-xl bg-[#181e2b] border border-[#252e40] flex items-center justify-center">
                  <Icon className={`w-5 h-5 ${step.color}`} />
                </div>
                <span className="font-mono text-xs font-bold text-slate-500">{step.num}</span>
              </div>
              <h3 className="font-heading text-lg font-bold text-white">{step.title}</h3>
              <p className="text-sm text-slate-400 leading-relaxed">{step.desc}</p>
            </div>
          );
        })}
      </div>
    </section>
  );
}

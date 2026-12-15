import Link from 'next/link';
import { Zap } from 'lucide-react';

export default function Footer() {
  return (
    <footer className="mt-10 space-y-10 pb-12">
      {/* Final CTA Band */}
      <div className="rounded-2xl bg-gradient-to-r from-blue-950/60 via-[#11151e] to-teal-950/60 border border-[#252e40] p-8 text-center space-y-4">
        <h2 className="font-heading text-2xl sm:text-3xl font-bold text-white">
          Ready to test your speed?
        </h2>
        <p className="text-sm text-slate-300 max-w-md mx-auto">
          Jump into a live match in under five seconds—no signup required.
        </p>
        <Link
          href="/play"
          className="min-h-[48px] px-7 py-3 rounded-xl brand-gradient-btn text-white font-semibold text-sm inline-flex items-center gap-2 transition-transform hover:scale-[1.02]"
        >
          <Zap className="w-4 h-4 fill-white" /> Find Race Now
        </Link>
      </div>

      {/* Footer Links */}
      <div className="border-t border-[#252e40] pt-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-400">
        <div className="flex flex-wrap items-center justify-center gap-5 font-mono">
          <Link href="/play" className="hover:text-white transition-colors">
            Play
          </Link>
          <Link href="/daily" className="hover:text-white transition-colors">
            Daily
          </Link>
          <Link href="/leaderboard" className="hover:text-white transition-colors">
            Leaderboard
          </Link>
          <Link href="/#how-it-works" className="hover:text-white transition-colors">
            How it works
          </Link>
          <a
            href="https://github.com/devAbdiT/TypeRace"
            target="_blank"
            rel="noreferrer"
            className="hover:text-white transition-colors"
          >
            GitHub
          </a>
          <Link href="/settings" className="hover:text-white transition-colors">
            Privacy
          </Link>
        </div>

        <p className="font-mono text-slate-500 text-center">
          Built with Next.js 16, PostgreSQL and Pusher
        </p>
      </div>
    </footer>
  );
}

import Link from 'next/link';
import Navbar from '@/components/layout/Navbar';
import { Keyboard, Home, Play } from 'lucide-react';

export default function NotFound() {
  return (
    <div className="min-h-screen flex flex-col bg-[#090b10] text-slate-50">
      <Navbar />
      <main className="flex-1 flex items-center justify-center px-4 py-16">
        <div className="max-w-md w-full rounded-2xl bg-[#11151e] border border-[#252e40] p-8 text-center space-y-5 shadow-2xl">
          <div className="w-12 h-12 rounded-2xl bg-blue-500/15 border border-blue-500/30 text-blue-400 flex items-center justify-center mx-auto">
            <Keyboard className="w-6 h-6" />
          </div>
          <p className="font-mono text-xs uppercase tracking-widest text-slate-500">404</p>
          <h1 className="font-heading text-2xl font-bold text-white">
            Looks like you mistyped: try the home page
          </h1>
          <p className="text-sm text-slate-400">
            The page or room you&apos;re looking for doesn&apos;t exist or has already been cleaned up.
          </p>
          <div className="flex flex-col sm:flex-row gap-3 justify-center pt-2">
            <Link
              href="/"
              className="min-h-[44px] px-5 py-2.5 rounded-xl brand-gradient-btn text-white text-sm font-semibold inline-flex items-center justify-center gap-2"
            >
              <Home className="w-4 h-4" /> Home page
            </Link>
            <Link
              href="/play"
              className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#181e2b] border border-[#252e40] hover:border-slate-500 text-slate-200 text-sm font-semibold inline-flex items-center justify-center gap-2"
            >
              <Play className="w-4 h-4" /> Play Hub
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}

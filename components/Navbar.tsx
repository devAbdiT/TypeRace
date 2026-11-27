'use client';

import { useState, useRef, useEffect } from 'react';
import Link from 'next/link';
import { useSession, signOut } from 'next-auth/react';
import { Keyboard, Trophy, User, Settings, LogOut, LogIn, ChevronDown, Flame, Shield } from 'lucide-react';
import MuteButton from '@/components/MuteButton';

export default function Navbar() {
  const { data: session, status } = useSession();
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const user = session?.user;
  const displayHandle = user?.username || user?.name || 'Racer';

  return (
    <header className="w-full max-w-4xl flex justify-between items-center py-6 mb-8 border-b border-[#2A2A2A] z-20">
      <Link href="/" className="flex items-center gap-3 group">
        <div className="p-2.5 rounded-xl bg-blue-600 text-white shadow-lg shadow-blue-500/20 group-hover:bg-blue-500 transition-colors">
          <Keyboard className="w-6 h-6" />
        </div>
        <span className="font-mono text-2xl font-black tracking-tight text-white">
          Type<span className="text-blue-400">Race</span>
        </span>
      </Link>

      <div className="flex items-center gap-2 sm:gap-3">
        <Link
          href="/daily"
          className="flex items-center gap-2 px-3 sm:px-4 py-2 rounded-xl bg-[#1A1A1A] border border-[#2A2A2A] hover:border-orange-500/50 font-mono text-sm text-slate-300 hover:text-orange-400 transition-all duration-200"
        >
          <Flame className="w-4 h-4 text-orange-400" />
          <span className="hidden sm:inline">Daily</span>
        </Link>

        <Link
          href="/ranked"
          className="flex items-center gap-2 px-3 sm:px-4 py-2 rounded-xl bg-[#1A1A1A] border border-[#2A2A2A] hover:border-purple-500/50 font-mono text-sm text-slate-300 hover:text-purple-400 transition-all duration-200"
        >
          <Shield className="w-4 h-4 text-purple-400" />
          <span className="hidden sm:inline">Ranked</span>
        </Link>

        <Link
          href="/leaderboard"
          className="flex items-center gap-2 px-3 sm:px-4 py-2 rounded-xl bg-[#1A1A1A] border border-[#2A2A2A] hover:border-slate-600 font-mono text-sm text-slate-300 hover:text-blue-400 transition-all duration-200"
        >
          <Trophy className="w-4 h-4 text-amber-400" />
          <span className="hidden sm:inline">Leaderboard</span>
        </Link>

        <MuteButton />

        {status === 'loading' ? (
          <div className="w-24 h-10 rounded-xl bg-[#1A1A1A] border border-[#2A2A2A] animate-pulse" />
        ) : user ? (
          <div className="relative" ref={dropdownRef}>
            <button
              type="button"
              onClick={() => setDropdownOpen((o) => !o)}
              className="flex items-center gap-2 px-2.5 py-1.5 rounded-xl bg-[#1A1A1A] border border-[#2A2A2A] hover:border-slate-600 transition-all"
            >
              {user.image ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={user.image}
                  alt={displayHandle}
                  referrerPolicy="no-referrer"
                  className="w-7 h-7 rounded-lg object-cover border border-slate-700"
                />
              ) : (
                <div className="w-7 h-7 rounded-lg bg-blue-600/20 border border-blue-500/30 flex items-center justify-center text-blue-400">
                  <User className="w-4 h-4" />
                </div>
              )}
              <span className="font-mono text-xs font-semibold text-slate-200 max-w-[100px] truncate hidden sm:inline">
                {displayHandle}
              </span>
              <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
            </button>

            {dropdownOpen && (
              <div className="absolute right-0 mt-2 w-48 rounded-xl bg-[#1A1A1A] border border-[#2A2A2A] shadow-2xl py-1.5 z-50 font-mono text-xs">
                {user.username ? (
                  <Link
                    href={`/profile/${encodeURIComponent(user.username)}`}
                    onClick={() => setDropdownOpen(false)}
                    className="flex items-center gap-2.5 px-4 py-2.5 text-slate-200 hover:bg-[#252525] transition-colors"
                  >
                    <User className="w-4 h-4 text-blue-400" />
                    Profile
                  </Link>
                ) : (
                  <Link
                    href="/onboarding"
                    onClick={() => setDropdownOpen(false)}
                    className="flex items-center gap-2.5 px-4 py-2.5 text-amber-400 hover:bg-[#252525] transition-colors"
                  >
                    <User className="w-4 h-4" />
                    Claim Username
                  </Link>
                )}

                <Link
                  href="/settings"
                  onClick={() => setDropdownOpen(false)}
                  className="flex items-center gap-2.5 px-4 py-2.5 text-slate-200 hover:bg-[#252525] transition-colors"
                >
                  <Settings className="w-4 h-4 text-slate-400" />
                  Settings
                </Link>

                <div className="my-1 border-t border-[#2A2A2A]" />

                <button
                  type="button"
                  onClick={() => {
                    setDropdownOpen(false);
                    signOut({ callbackUrl: '/' });
                  }}
                  className="w-full flex items-center gap-2.5 px-4 py-2.5 text-rose-400 hover:bg-[#252525] transition-colors text-left"
                >
                  <LogOut className="w-4 h-4" />
                  Sign out
                </button>
              </div>
            )}
          </div>
        ) : (
          <Link
            href="/signin"
            className="flex items-center gap-2 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-mono text-sm font-semibold shadow-lg shadow-blue-500/20 transition-all"
          >
            <LogIn className="w-4 h-4" />
            <span>Sign in</span>
          </Link>
        )}
      </div>
    </header>
  );
}

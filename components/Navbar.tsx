'use client';

import { useState, useRef, useEffect } from 'react';
import Link from 'next/link';
import { useSession, signOut } from 'next-auth/react';
import { Keyboard, Trophy, User, Settings, LogOut, LogIn, ChevronDown, Flame, Shield, Bell, Users, Radio, Swords } from 'lucide-react';
import MuteButton from '@/components/MuteButton';
import { getPusherClient } from '@/lib/pusher';

interface NotificationItem {
  id: string;
  text: string;
  href: string;
}

export default function Navbar() {
  const { data: session, status } = useSession();
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const notifRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setDropdownOpen(false);
      }
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Presence ping (at most once per 60s) & private-user-{userId} live notifications
  useEffect(() => {
    const userId = session?.user?.id;
    if (!userId) return;

    fetch('/api/presence/ping', { method: 'POST' }).catch(() => {});
    const pingInterval = setInterval(() => {
      fetch('/api/presence/ping', { method: 'POST' }).catch(() => {});
    }, 60_000);

    const pusher = getPusherClient();
    const channelName = `private-user-${userId}`;
    const channel = pusher.subscribe(channelName);

    const pushNotif = (text: string, href: string) => {
      setNotifications((prev) => [{ id: `${Date.now()}-${Math.random()}`, text, href }, ...prev].slice(0, 10));
      setUnreadCount((c) => c + 1);
    };

    channel.bind('friend-request', (data: { fromUsername: string }) => {
      pushNotif(`${data.fromUsername} sent you a friend request`, '/friends');
    });
    channel.bind('friend-accepted', (data: { username: string }) => {
      pushNotif(`${data.username} accepted your friend request`, '/friends');
    });
    channel.bind('challenge-invite', (data: { code: string; fromUsername: string; targetWpm: number }) => {
      pushNotif(`${data.fromUsername} challenged you: Beat ${data.targetWpm} WPM!`, `/c/${data.code}`);
    });
    channel.bind('challenge-beaten', (data: { code: string; challengerName: string; wpm: number }) => {
      pushNotif(`${data.challengerName} beat your challenge (${data.wpm} WPM)!`, `/c/${data.code}`);
    });
    channel.bind('season-ended', (data: { seasonNumber: number; finalRank: number; rating: number }) => {
      pushNotif(
        `Season ${data.seasonNumber} ended — you finished #${data.finalRank} (${data.rating} Elo)!`,
        `/seasons/${data.seasonNumber}`
      );
    });
    channel.bind('tournament-reminder', (data: { tournamentId: string; message: string }) => {
      pushNotif(data.message, `/tournaments/${data.tournamentId}`);
    });
    channel.bind('tournament-cancelled', (data: { tournamentId: string; name: string; reason: string }) => {
      pushNotif(`${data.name} cancelled: ${data.reason}`, `/tournaments/${data.tournamentId}`);
    });

    return () => {
      clearInterval(pingInterval);
      channel.unbind_all();
      pusher.unsubscribe(channelName);
    };
  }, [session?.user?.id]);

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
          href="/live"
          className="flex items-center gap-2 px-3 sm:px-4 py-2 rounded-xl bg-[#1A1A1A] border border-[#2A2A2A] hover:border-rose-500/50 font-mono text-sm text-slate-300 hover:text-rose-400 transition-all duration-200"
        >
          <Radio className="w-4 h-4 text-rose-400" />
          <span className="hidden sm:inline">Live</span>
        </Link>

        <Link
          href="/daily"
          className="flex items-center gap-2 px-3 sm:px-4 py-2 rounded-xl bg-[#1A1A1A] border border-[#2A2A2A] hover:border-orange-500/50 font-mono text-sm text-slate-300 hover:text-orange-400 transition-all duration-200"
        >
          <Flame className="w-4 h-4 text-orange-400" />
          <span className="hidden sm:inline">Daily</span>
        </Link>

        <Link
          href="/tournaments"
          className="flex items-center gap-2 px-3 sm:px-4 py-2 rounded-xl bg-[#1A1A1A] border border-[#2A2A2A] hover:border-emerald-500/50 font-mono text-sm text-slate-300 hover:text-emerald-400 transition-all duration-200"
        >
          <Swords className="w-4 h-4 text-emerald-400" />
          <span className="hidden sm:inline">Tournaments</span>
        </Link>

        <Link
          href="/seasons"
          className="flex items-center gap-2 px-3 sm:px-4 py-2 rounded-xl bg-[#1A1A1A] border border-[#2A2A2A] hover:border-amber-500/50 font-mono text-sm text-slate-300 hover:text-amber-400 transition-all duration-200"
        >
          <Trophy className="w-4 h-4 text-amber-400" />
          <span className="hidden sm:inline">Seasons</span>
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

        {user && (
          <div className="relative" ref={notifRef}>
            <button
              type="button"
              aria-label="Notifications"
              onClick={() => {
                setNotifOpen((o) => !o);
                setUnreadCount(0);
              }}
              className="relative p-2.5 rounded-xl bg-[#1A1A1A] border border-[#2A2A2A] hover:border-slate-600 text-slate-300 hover:text-white transition-all cursor-pointer"
            >
              <Bell className="w-4 h-4" />
              {unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-red-500 text-white text-[10px] font-bold flex items-center justify-center">
                  {unreadCount}
                </span>
              )}
            </button>

            {notifOpen && (
              <div className="absolute right-0 mt-2 w-72 rounded-xl bg-[#1A1A1A] border border-[#2A2A2A] shadow-2xl py-2 z-50 font-mono text-xs">
                <div className="px-4 py-1.5 text-[11px] text-slate-500 uppercase tracking-wider border-b border-[#262626]">
                  Notifications
                </div>
                {notifications.length === 0 ? (
                  <p className="px-4 py-3 text-slate-500">No new notifications</p>
                ) : (
                  notifications.map((n) => (
                    <Link
                      key={n.id}
                      href={n.href}
                      onClick={() => setNotifOpen(false)}
                      className="block px-4 py-2.5 text-slate-200 hover:bg-[#252525] transition-colors"
                    >
                      {n.text}
                    </Link>
                  ))
                )}
              </div>
            )}
          </div>
        )}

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
                  href="/friends"
                  onClick={() => setDropdownOpen(false)}
                  className="flex items-center gap-2.5 px-4 py-2.5 text-slate-200 hover:bg-[#252525] transition-colors"
                >
                  <Users className="w-4 h-4 text-emerald-400" />
                  Friends
                </Link>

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

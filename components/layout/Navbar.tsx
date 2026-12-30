'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { usePathname } from 'next/navigation';
import { useSession, signOut } from 'next-auth/react';
import * as DropdownMenu from '@radix-ui/react-dropdown-menu';
import {
  Keyboard,
  Trophy,
  User,
  Settings,
  LogOut,
  LogIn,
  ChevronDown,
  Flame,
  Shield,
  Bell,
  Users,
  Radio,
  Swords,
  Play,
  Menu,
  X,
  HelpCircle,
} from 'lucide-react';
import MuteButton from '@/components/MuteButton';
import { getPusherClient } from '@/lib/pusher';

interface NotificationItem {
  id: string;
  text: string;
  href: string;
}

export default function Navbar() {
  const pathname = usePathname();
  const { data: session, status } = useSession();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [hasLiveRaces, setHasLiveRaces] = useState(false);
  const notifRef = useRef<HTMLDivElement>(null);
  const menuDialogRef = useRef<HTMLDialogElement>(null);

  const user = session?.user;
  const displayHandle = user?.username || user?.name || 'Racer';

  useEffect(() => {
    const dialog = menuDialogRef.current;
    if (!mobileMenuOpen || !dialog) return;
    dialog.showModal();
    const desktop = window.matchMedia('(min-width: 768px)');
    const closeOnDesktop = () => {
      if (desktop.matches) setMobileMenuOpen(false);
    };
    desktop.addEventListener('change', closeOnDesktop);
    return () => {
      desktop.removeEventListener('change', closeOnDesktop);
      if (dialog.open) dialog.close();
    };
  }, [mobileMenuOpen]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Lightweight live race check for the red dot indicator
  useEffect(() => {
    let active = true;
    fetch('/api/rooms/live')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && Array.isArray(data?.rooms)) {
          setHasLiveRaces(data.rooms.length > 0);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  // Presence ping & private-user-{userId} live notifications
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
      setNotifications((prev) =>
        [{ id: `${Date.now()}-${Math.random()}`, text, href }, ...prev].slice(0, 10)
      );
      setUnreadCount((c) => c + 1);
    };

    channel.bind('friend-request', (data: { fromUsername: string }) => {
      pushNotif(`${data.fromUsername} sent you a friend request`, '/friends');
    });
    channel.bind('friend-accepted', (data: { username: string }) => {
      pushNotif(`${data.username} accepted your friend request`, '/friends');
    });
    channel.bind(
      'challenge-invite',
      (data: { code: string; fromUsername: string; targetWpm: number }) => {
        pushNotif(
          `${data.fromUsername} challenged you: Beat ${data.targetWpm} WPM!`,
          `/c/${data.code}`
        );
      }
    );
    channel.bind(
      'challenge-beaten',
      (data: { code: string; challengerName: string; wpm: number }) => {
        pushNotif(
          `${data.challengerName} beat your challenge (${data.wpm} WPM)!`,
          `/c/${data.code}`
        );
      }
    );
    channel.bind(
      'season-ended',
      (data: { seasonNumber: number; finalRank: number; rating: number }) => {
        pushNotif(
          `Season ${data.seasonNumber} ended — you finished #${data.finalRank} (${data.rating} Elo)!`,
          `/seasons/${data.seasonNumber}`
        );
      }
    );
    channel.bind(
      'tournament-reminder',
      (data: { tournamentId: string; message: string }) => {
        pushNotif(data.message, `/tournaments/${data.tournamentId}`);
      }
    );
    channel.bind(
      'tournament-cancelled',
      (data: { tournamentId: string; name: string; reason: string }) => {
        pushNotif(
          `${data.name} cancelled: ${data.reason}`,
          `/tournaments/${data.tournamentId}`
        );
      }
    );

    return () => {
      clearInterval(pingInterval);
      channel.unbind_all();
      pusher.unsubscribe(channelName);
    };
  }, [session?.user?.id]);

  const isActive = (href: string) =>
    href === '/' ? pathname === '/' : pathname.startsWith(href);

  const navLinkClass = (href: string) =>
    `px-3.5 py-2 rounded-xl text-sm font-medium transition-colors inline-flex items-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
      isActive(href)
        ? 'bg-white/10 text-white'
        : 'text-slate-400 hover:text-white hover:bg-white/5'
    }`;

  const profileHref = user?.username
    ? `/profile/${encodeURIComponent(user.username)}`
    : '/signin';

  return (
    <>
      <header className="sticky top-0 z-40 w-full h-16 border-b border-[var(--border)] bg-[#090b10]/85 backdrop-blur-md">
        <div className="max-w-7xl mx-auto h-full px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
          {/* Left: Logo + Primary Nav */}
          <div className="flex items-center gap-8">
            <Link
              href="/"
              className="flex items-center gap-2.5 group shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 rounded-xl"
            >
              <div className="p-2 rounded-xl brand-gradient-btn text-white transition-transform group-hover:scale-105">
                <Keyboard className="w-5 h-5" />
              </div>
              <span className="font-heading text-xl font-bold tracking-tight text-white">
                Type<span className="brand-gradient-text">Race</span>
              </span>
            </Link>

            <nav aria-label="Main navigation" className="hidden md:flex items-center gap-1">
              <Link href="/play" className={navLinkClass('/play')}>
                <Play className="w-4 h-4 text-blue-400" />
                Play
              </Link>

              <Link href="/daily" className={navLinkClass('/daily')}>
                <Flame className="w-4 h-4 text-amber-400" />
                Daily
              </Link>

              <Link href="/leaderboard" className={navLinkClass('/leaderboard')}>
                <Trophy className="w-4 h-4 text-emerald-400" />
                Leaderboard
              </Link>

              <DropdownMenu.Root>
                <DropdownMenu.Trigger asChild>
                  <button
                    type="button"
                    className="px-3.5 py-2 rounded-xl text-sm font-medium text-slate-400 hover:text-white hover:bg-white/5 transition-colors inline-flex items-center gap-1.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                  >
                    More
                    {hasLiveRaces && (
                      <span
                        className="w-2 h-2 rounded-full bg-rose-500 animate-pulse"
                        aria-label="Live races active"
                      />
                    )}
                    <ChevronDown className="w-3.5 h-3.5" />
                  </button>
                </DropdownMenu.Trigger>

                <DropdownMenu.Portal>
                  <DropdownMenu.Content
                    align="start"
                    sideOffset={8}
                    className="z-50 w-52 rounded-2xl bg-[#11151e] border border-[#252e40] p-1.5 shadow-2xl text-sm"
                  >
                    <DropdownMenu.Item asChild>
                      <Link
                        href="/practice"
                        className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-slate-200 hover:bg-white/10 focus:bg-white/10 outline-none"
                      >
                        <Keyboard className="w-4 h-4 text-sky-400" />
                        Solo Practice
                      </Link>
                    </DropdownMenu.Item>

                    <DropdownMenu.Item asChild>
                      <Link
                        href="/live"
                        className="flex items-center justify-between px-3 py-2.5 rounded-xl text-slate-200 hover:bg-white/10 focus:bg-white/10 outline-none"
                      >
                        <span className="flex items-center gap-2.5">
                          <Radio className="w-4 h-4 text-rose-400" />
                          Live Races
                        </span>
                        {hasLiveRaces && (
                          <span className="w-2 h-2 rounded-full bg-rose-500 animate-pulse" />
                        )}
                      </Link>
                    </DropdownMenu.Item>

                    <DropdownMenu.Item asChild>
                      <Link
                        href="/ranked"
                        className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-slate-200 hover:bg-white/10 focus:bg-white/10 outline-none"
                      >
                        <Shield className="w-4 h-4 text-purple-400" />
                        Ranked Ladder
                      </Link>
                    </DropdownMenu.Item>

                    <DropdownMenu.Item asChild>
                      <Link
                        href="/seasons"
                        className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-slate-200 hover:bg-white/10 focus:bg-white/10 outline-none"
                      >
                        <Trophy className="w-4 h-4 text-amber-400" />
                        Seasons
                      </Link>
                    </DropdownMenu.Item>

                    <DropdownMenu.Item asChild>
                      <Link
                        href="/tournaments"
                        className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-slate-200 hover:bg-white/10 focus:bg-white/10 outline-none"
                      >
                        <Swords className="w-4 h-4 text-emerald-400" />
                        Tournaments
                      </Link>
                    </DropdownMenu.Item>

                    <DropdownMenu.Separator className="my-1 h-px bg-[#252e40]" />

                    <DropdownMenu.Item asChild>
                      <Link
                        href="/how-it-works"
                        className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-slate-300 hover:bg-white/10 focus:bg-white/10 outline-none"
                      >
                        <HelpCircle className="w-4 h-4 text-slate-400" />
                        How it works
                      </Link>
                    </DropdownMenu.Item>
                  </DropdownMenu.Content>
                </DropdownMenu.Portal>
              </DropdownMenu.Root>
            </nav>
          </div>

          {/* Right Controls */}
          <div className="flex items-center gap-2 sm:gap-2.5">
            <div className="hidden sm:block">
              <MuteButton />
            </div>

            {user && (
              <div className="relative" ref={notifRef}>
                <button
                  type="button"
                  aria-label="Notifications"
                  onClick={() => {
                    setNotifOpen((o) => !o);
                    setUnreadCount(0);
                  }}
                  className="relative min-w-[44px] min-h-[44px] p-2.5 rounded-xl bg-[#11151e] border border-[#252e40] hover:border-slate-500 text-slate-300 hover:text-white transition-colors flex items-center justify-center cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                >
                  <Bell className="w-4 h-4" />
                  {unreadCount > 0 && (
                    <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-500 text-white text-[10px] font-bold flex items-center justify-center">
                      {unreadCount}
                    </span>
                  )}
                </button>

                {notifOpen && (
                  <div className="absolute right-0 mt-2 w-72 rounded-2xl bg-[#11151e] border border-[#252e40] shadow-2xl py-2 z-50 text-xs">
                    <div className="px-4 py-1.5 text-[11px] font-mono text-slate-500 uppercase tracking-wider border-b border-[#252e40]">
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
                          className="block px-4 py-2.5 text-slate-200 hover:bg-white/5 transition-colors"
                        >
                          {n.text}
                        </Link>
                      ))
                    )}
                  </div>
                )}
              </div>
            )}

            {/* Desktop User Avatar Dropdown or Sign In */}
            <div className="hidden md:block">
              {status === 'loading' ? (
                <div className="w-24 h-10 rounded-xl bg-[#11151e] border border-[#252e40] animate-pulse" />
              ) : user ? (
                <DropdownMenu.Root>
                  <DropdownMenu.Trigger asChild>
                    <button
                      type="button"
                      className="flex items-center gap-2 px-2.5 py-1.5 min-h-[44px] rounded-xl bg-[#11151e] border border-[#252e40] hover:border-slate-500 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                    >
                      {user.image ? (
                        <Image
                          src={user.image}
                          alt={displayHandle}
                          width={28}
                          height={28}
                          className="w-7 h-7 rounded-lg object-cover border border-slate-700"
                        />
                      ) : (
                        <div className="w-7 h-7 rounded-lg bg-blue-600/20 border border-blue-500/30 flex items-center justify-center text-blue-400">
                          <User className="w-4 h-4" />
                        </div>
                      )}
                      <span className="font-mono text-xs font-semibold text-slate-200 max-w-[110px] truncate">
                        {displayHandle}
                      </span>
                      <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
                    </button>
                  </DropdownMenu.Trigger>

                  <DropdownMenu.Portal>
                    <DropdownMenu.Content
                      align="end"
                      sideOffset={8}
                      className="z-50 w-52 rounded-2xl bg-[#11151e] border border-[#252e40] p-1.5 shadow-2xl text-xs font-mono"
                    >
                      <DropdownMenu.Item asChild>
                        <Link
                          href={user.username ? `/profile/${encodeURIComponent(user.username)}` : '/onboarding'}
                          className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-slate-200 hover:bg-white/10 focus:bg-white/10 outline-none"
                        >
                          <User className="w-4 h-4 text-blue-400" />
                          {user.username ? 'Profile' : 'Claim Username'}
                        </Link>
                      </DropdownMenu.Item>

                      <DropdownMenu.Item asChild>
                        <Link
                          href="/friends"
                          className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-slate-200 hover:bg-white/10 focus:bg-white/10 outline-none"
                        >
                          <Users className="w-4 h-4 text-emerald-400" />
                          Friends
                        </Link>
                      </DropdownMenu.Item>

                      <DropdownMenu.Item asChild>
                        <Link
                          href="/settings"
                          className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-slate-200 hover:bg-white/10 focus:bg-white/10 outline-none"
                        >
                          <Settings className="w-4 h-4 text-slate-400" />
                          Settings
                        </Link>
                      </DropdownMenu.Item>

                      <DropdownMenu.Separator className="my-1 h-px bg-[#252e40]" />

                      <DropdownMenu.Item
                        onSelect={() => signOut({ callbackUrl: '/' })}
                        className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-rose-400 hover:bg-white/10 focus:bg-white/10 outline-none cursor-pointer"
                      >
                        <LogOut className="w-4 h-4" />
                        Sign out
                      </DropdownMenu.Item>
                    </DropdownMenu.Content>
                  </DropdownMenu.Portal>
                </DropdownMenu.Root>
              ) : (
                <Link
                  href="/signin"
                  className="flex items-center gap-2 px-4 py-2 min-h-[44px] rounded-xl brand-gradient-btn text-white text-sm font-semibold transition-transform hover:scale-[1.02]"
                >
                  <LogIn className="w-4 h-4" />
                  <span>Sign in</span>
                </Link>
              )}
            </div>

            {/* Mobile Hamburger */}
            <button
              type="button"
              aria-label="Open menu"
              onClick={() => setMobileMenuOpen(true)}
              className="md:hidden min-w-[44px] min-h-[44px] rounded-xl bg-[#11151e] border border-[#252e40] flex items-center justify-center text-slate-200 cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Full-Height Sheet */}
      {mobileMenuOpen && (
        <dialog
          ref={menuDialogRef}
          aria-label="Navigation menu"
          onCancel={() => setMobileMenuOpen(false)}
          className="fixed inset-0 m-0 h-dvh max-h-none w-full max-w-none border-0 bg-[#090b10] text-white flex flex-col p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] overflow-y-auto"
        >
          <div className="flex items-center justify-between pb-4 border-b border-[#252e40]">
            <span className="font-heading text-xl font-bold text-white">Menu</span>
            <button
              type="button"
              aria-label="Close menu"
              onClick={() => setMobileMenuOpen(false)}
              className="min-w-[44px] min-h-[44px] rounded-xl bg-[#11151e] border border-[#252e40] flex items-center justify-center text-slate-200"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="py-5 space-y-6 flex-1">
            <div className="space-y-2">
              <p className="font-mono text-[11px] uppercase tracking-wider text-slate-500 px-2">
                Race
              </p>
              <Link
                href="/play"
                onClick={() => setMobileMenuOpen(false)}
                className="flex items-center gap-3 px-3 py-3 rounded-xl bg-[#11151e] text-white font-medium min-h-[44px]"
              >
                <Play className="w-4 h-4 text-blue-400" /> Quick Match
              </Link>
              <Link
                href="/daily"
                onClick={() => setMobileMenuOpen(false)}
                className="flex items-center gap-3 px-3 py-3 rounded-xl bg-[#11151e] text-white font-medium min-h-[44px]"
              >
                <Flame className="w-4 h-4 text-amber-400" /> Daily Challenge
              </Link>
              <Link
                href="/practice"
                onClick={() => setMobileMenuOpen(false)}
                className="flex items-center gap-3 px-3 py-3 rounded-xl bg-[#11151e] text-white font-medium min-h-[44px]"
              >
                <Keyboard className="w-4 h-4 text-sky-400" /> Solo Practice
              </Link>
              <Link
                href="/live"
                onClick={() => setMobileMenuOpen(false)}
                className="flex items-center justify-between px-3 py-3 rounded-xl bg-[#11151e] text-white font-medium min-h-[44px]"
              >
                <span className="flex items-center gap-3">
                  <Radio className="w-4 h-4 text-rose-400" /> Live Races
                </span>
                {hasLiveRaces && <span className="w-2 h-2 rounded-full bg-rose-500 animate-pulse" />}
              </Link>
            </div>

            <div className="space-y-2">
              <p className="font-mono text-[11px] uppercase tracking-wider text-slate-500 px-2">
                Compete
              </p>
              <Link
                href="/leaderboard"
                onClick={() => setMobileMenuOpen(false)}
                className="flex items-center gap-3 px-3 py-3 rounded-xl bg-[#11151e] text-white font-medium min-h-[44px]"
              >
                <Trophy className="w-4 h-4 text-emerald-400" /> Leaderboard
              </Link>
              <Link
                href="/ranked"
                onClick={() => setMobileMenuOpen(false)}
                className="flex items-center gap-3 px-3 py-3 rounded-xl bg-[#11151e] text-white font-medium min-h-[44px]"
              >
                <Shield className="w-4 h-4 text-purple-400" /> Ranked Ladder
              </Link>
              <Link
                href="/seasons"
                onClick={() => setMobileMenuOpen(false)}
                className="flex items-center gap-3 px-3 py-3 rounded-xl bg-[#11151e] text-white font-medium min-h-[44px]"
              >
                <Trophy className="w-4 h-4 text-amber-400" /> Seasons
              </Link>
              <Link
                href="/tournaments"
                onClick={() => setMobileMenuOpen(false)}
                className="flex items-center gap-3 px-3 py-3 rounded-xl bg-[#11151e] text-white font-medium min-h-[44px]"
              >
                <Swords className="w-4 h-4 text-emerald-400" /> Tournaments
              </Link>
            </div>

            <div className="space-y-2">
              <p className="font-mono text-[11px] uppercase tracking-wider text-slate-500 px-2">
                Account
              </p>
              {user ? (
                <>
                  <Link
                    href={profileHref}
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex items-center gap-3 px-3 py-3 rounded-xl bg-[#11151e] text-white font-medium min-h-[44px]"
                  >
                    <User className="w-4 h-4 text-blue-400" /> Profile ({displayHandle})
                  </Link>
                  <Link
                    href="/friends"
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex items-center gap-3 px-3 py-3 rounded-xl bg-[#11151e] text-white font-medium min-h-[44px]"
                  >
                    <Users className="w-4 h-4 text-emerald-400" /> Friends
                  </Link>
                  <Link
                    href="/settings"
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex items-center gap-3 px-3 py-3 rounded-xl bg-[#11151e] text-white font-medium min-h-[44px]"
                  >
                    <Settings className="w-4 h-4 text-slate-400" /> Settings
                  </Link>
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      signOut({ callbackUrl: '/' });
                    }}
                    className="w-full flex items-center gap-3 px-3 py-3 rounded-xl bg-[#11151e] text-rose-400 font-medium min-h-[44px] text-left"
                  >
                    <LogOut className="w-4 h-4" /> Sign out
                  </button>
                </>
              ) : (
                <Link
                  href="/signin"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex items-center justify-center gap-2 px-4 py-3 rounded-xl brand-gradient-btn text-white font-semibold min-h-[44px]"
                >
                  <LogIn className="w-4 h-4" /> Sign in
                </Link>
              )}
            </div>
          </div>
        </dialog>
      )}

      {/* Mobile Bottom Tab Bar */}
      <nav
        aria-label="Mobile quick navigation"
        className="fixed bottom-0 inset-x-0 z-40 md:hidden border-t border-[var(--border)] bg-[#090b10]/95 backdrop-blur-md pb-[env(safe-area-inset-bottom)]"
      >
        <div className="grid grid-cols-5 h-14 text-[11px] font-medium">
          <Link
            href="/play"
            className={`flex flex-col items-center justify-center gap-0.5 ${
              isActive('/play') || isActive('/practice') ? 'text-blue-300' : 'text-slate-400'
            }`}
          >
            <Play className="w-4 h-4" />
            <span>Play</span>
          </Link>
          <Link
            href="/daily"
            className={`flex flex-col items-center justify-center gap-0.5 ${
              isActive('/daily') ? 'text-amber-400' : 'text-slate-400'
            }`}
          >
            <Flame className="w-4 h-4" />
            <span>Daily</span>
          </Link>
          <Link
            href="/live"
            className={`relative flex flex-col items-center justify-center gap-0.5 ${
              isActive('/live') ? 'text-rose-400' : 'text-slate-400'
            }`}
          >
            <Radio className="w-4 h-4" />
            <span>Live</span>
            {hasLiveRaces && (
              <span className="absolute top-2 right-4 w-1.5 h-1.5 rounded-full bg-rose-500" />
            )}
          </Link>
          <Link
            href="/ranked"
            className={`flex flex-col items-center justify-center gap-0.5 ${
              isActive('/ranked') ? 'text-purple-400' : 'text-slate-400'
            }`}
          >
            <Shield className="w-4 h-4" />
            <span>Ranked</span>
          </Link>
          <Link
            href={profileHref}
            className={`flex flex-col items-center justify-center gap-0.5 ${
              pathname.startsWith('/profile') ? 'text-white' : 'text-slate-400'
            }`}
          >
            <User className="w-4 h-4" />
            <span>Profile</span>
          </Link>
        </div>
      </nav>
    </>
  );
}

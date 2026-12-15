import type { Metadata } from 'next';
import { db } from '@/lib/db';
import { getAuthSession } from '@/lib/auth';
import { MODE_CONFIGS, type GameModeId } from '@/lib/modes';
import Navbar from '@/components/layout/Navbar';
import PageHeader from '@/components/layout/PageHeader';
import PlayHubClient from '@/components/play/PlayHubClient';

export const metadata: Metadata = {
  title: 'Play — TypeRace',
  description:
    'Join Quick Match, create a custom 3-step room, enter a room code, or warm up in Solo Practice.',
  openGraph: {
    title: 'Play — TypeRace',
    description: 'Choose Quick Match, Create Room, Join Room, or Solo Practice.',
    type: 'website',
  },
};

export const dynamic = 'force-dynamic';

export default async function PlayPage({
  searchParams,
}: {
  searchParams: Promise<{ mode?: string; tab?: string; username?: string }>;
}) {
  const [session, params, activePlayersCount] = await Promise.all([
    getAuthSession(),
    searchParams,
    db.player
      .count({
        where: {
          connected: true,
          room: { status: { in: ['WAITING', 'COUNTDOWN', 'IN_PROGRESS'] } },
        },
      })
      .catch(() => 0),
  ]);

  const rawMode = (params.mode || 'classic') as GameModeId;
  const initialMode: GameModeId = rawMode in MODE_CONFIGS ? rawMode : 'classic';
  const rawTab = params.tab;
  const initialTab =
    rawTab === 'create' || rawTab === 'join' || rawTab === 'solo' ? rawTab : 'quick';

  const user =
    session?.user?.id && session.user.username
      ? {
          id: session.user.id,
          username: session.user.username,
          image: session.user.image ?? null,
        }
      : null;

  return (
    <div className="min-h-screen flex flex-col bg-[#090b10] text-slate-50">
      <Navbar />
      <main className="flex-1 w-full max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        <PageHeader
          title="Play Hub"
          subtitle="Match with global opponents, host a custom lobby, join by code, or practice solo."
        />

        <PlayHubClient
          user={user}
          initialMode={initialMode}
          initialTab={initialTab}
          autoStartUsername={params.username}
          activePlayersCount={activePlayersCount}
        />
      </main>
    </div>
  );
}

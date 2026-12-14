import { notFound } from 'next/navigation';
import { db } from '@/lib/db';
import { getAuthSession } from '@/lib/auth';
import { syncTournamentDeadlines } from '@/lib/tournamentService';
import Navbar from '@/components/Navbar';
import FloatingLetters from '@/components/FloatingLetters';
import BracketClient from '@/components/BracketClient';

export const dynamic = 'force-dynamic';

export default async function TournamentBracketPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const [session] = await Promise.all([
    getAuthSession(),
    syncTournamentDeadlines(id),
  ]);

  const tournament = await db.tournament.findUnique({
    where: { id },
    include: {
      entries: {
        include: { user: { select: { id: true, username: true } } },
        orderBy: [{ seed: 'asc' }, { ratingAtEntry: 'desc' }],
      },
      matches: {
        orderBy: [{ round: 'asc' }, { slot: 'asc' }],
      },
    },
  });

  if (!tournament) {
    notFound();
  }

  return (
    <main className="min-h-screen bg-[#0F0F0F] text-slate-100 flex flex-col items-center p-4 relative overflow-hidden">
      <FloatingLetters />
      <Navbar />
      <BracketClient
        currentUserId={session?.user?.id ?? null}
        initialTournament={{
          id: tournament.id,
          name: tournament.name,
          mode: tournament.mode,
          status: tournament.status,
          currentRound: tournament.currentRound,
          entries: tournament.entries.map((e) => ({
            userId: e.userId,
            username: e.user.username || 'Racer',
            seed: e.seed,
            placement: e.placement,
          })),
          matches: tournament.matches,
        }}
      />
    </main>
  );
}

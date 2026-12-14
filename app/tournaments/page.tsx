import { db } from '@/lib/db';
import { getAuthSession } from '@/lib/auth';
import { ensureWeeklyTournament, syncTournamentDeadlines } from '@/lib/tournamentService';
import Navbar from '@/components/Navbar';
import FloatingLetters from '@/components/FloatingLetters';
import TournamentsClient from '@/components/TournamentsClient';

export const dynamic = 'force-dynamic';

export default async function TournamentsPage() {
  const [session, ensured] = await Promise.all([
    getAuthSession(),
    ensureWeeklyTournament(),
  ]);

  await syncTournamentDeadlines(ensured.id);

  const tournaments = await db.tournament.findMany({
    include: {
      entries: {
        include: { user: { select: { id: true, username: true } } },
        orderBy: [{ placement: 'asc' }, { ratingAtEntry: 'desc' }],
      },
    },
    orderBy: { startsAt: 'desc' },
    take: 15,
  });

  const userId = session?.user?.id;
  const upcomingRow =
    tournaments.find((t) => t.status === 'registration' || t.status === 'running') ?? null;

  const mapSummary = (t: (typeof tournaments)[number]) => {
    const winner = t.entries.find((e) => e.placement === 1)?.user.username ?? null;
    return {
      id: t.id,
      name: t.name,
      size: t.size,
      mode: t.mode,
      startsAt: t.startsAt.toISOString(),
      registrationClosesAt: t.registrationClosesAt.toISOString(),
      status: t.status,
      entriesCount: t.entries.length,
      isRegistered: Boolean(userId && t.entries.some((e) => e.userId === userId)),
      participants: t.entries.map((e) => ({
        userId: e.userId,
        username: e.user.username || 'Racer',
        ratingAtEntry: e.ratingAtEntry,
      })),
      winnerUsername: winner,
    };
  };

  const pastRows = tournaments
    .filter((t) => t.status === 'finished' || t.status === 'cancelled')
    .map(mapSummary);

  return (
    <main className="min-h-screen bg-[#0F0F0F] text-slate-100 flex flex-col items-center p-4 relative overflow-hidden">
      <FloatingLetters />
      <Navbar />
      <TournamentsClient
        upcoming={upcomingRow ? mapSummary(upcomingRow) : null}
        past={pastRows}
        isAuthenticated={Boolean(userId)}
      />
    </main>
  );
}

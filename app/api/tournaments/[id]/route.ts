import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { syncTournamentDeadlines } from '@/lib/tournamentService';

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    await syncTournamentDeadlines(id);

    const tournament = await db.tournament.findUnique({
      where: { id },
      include: {
        entries: {
          include: {
            user: { select: { id: true, username: true, rating: true } },
          },
          orderBy: [{ seed: 'asc' }, { ratingAtEntry: 'desc' }],
        },
        matches: {
          orderBy: [{ round: 'asc' }, { slot: 'asc' }],
        },
      },
    });

    if (!tournament) {
      return NextResponse.json({ error: 'Tournament not found' }, { status: 404 });
    }

    return NextResponse.json({ tournament });
  } catch (error) {
    console.error('GET /api/tournaments/[id] error:', error);
    return NextResponse.json({ error: 'Failed to fetch tournament' }, { status: 500 });
  }
}

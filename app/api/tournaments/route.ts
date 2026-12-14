import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getAuthSession } from '@/lib/auth';
import { db } from '@/lib/db';
import { parseBody } from '@/lib/apiHelpers';
import { ensureCurrentSeason } from '@/lib/seasonService';
import { ensureWeeklyTournament } from '@/lib/tournamentService';

const createTournamentSchema = z.object({
  name: z.string().trim().min(3).max(60),
  size: z.union([z.literal(8), z.literal(16), z.literal(32)]),
  mode: z.enum(['classic', 'words-25', 'words-50', 'hard']).default('classic'),
  startsAt: z.string().datetime(),
});

export async function GET() {
  try {
    await ensureWeeklyTournament();
    const tournaments = await db.tournament.findMany({
      include: {
        _count: { select: { entries: true } },
      },
      orderBy: { startsAt: 'desc' },
      take: 20,
    });
    return NextResponse.json({ tournaments });
  } catch (error) {
    console.error('GET /api/tournaments error:', error);
    return NextResponse.json({ error: 'Failed to load tournaments' }, { status: 500 });
  }
}

// POST /api/tournaments - Admin-only custom tournament creation
export async function POST(req: NextRequest) {
  const session = await getAuthSession();
  if (!session?.user?.id || session.user.role !== 'admin') {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const parsed = await parseBody(req, createTournamentSchema);
  if (!parsed.success) {
    return parsed.response;
  }

  try {
    const startsAt = new Date(parsed.data.startsAt);
    const registrationClosesAt = new Date(startsAt.getTime() - 10 * 60 * 1000);
    const activeSeason = await ensureCurrentSeason();

    const tournament = await db.tournament.create({
      data: {
        name: parsed.data.name,
        size: parsed.data.size,
        mode: parsed.data.mode,
        seasonId: activeSeason.id,
        startsAt,
        registrationClosesAt,
        status: 'registration',
      },
    });

    return NextResponse.json({ tournament }, { status: 201 });
  } catch (error) {
    console.error('POST /api/tournaments error:', error);
    return NextResponse.json({ error: 'Failed to create tournament' }, { status: 500 });
  }
}

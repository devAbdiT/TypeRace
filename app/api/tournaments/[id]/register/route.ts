import { NextRequest, NextResponse } from 'next/server';
import { getAuthSession } from '@/lib/auth';
import { db } from '@/lib/db';
import { TOURNAMENT_MIN_RANKED_RACES } from '@/lib/config';
import { checkLimit } from '@/lib/rateLimit';
import { rateLimitResponse } from '@/lib/apiHelpers';
import { applySeasonResetIfNeeded, ensureCurrentSeason } from '@/lib/seasonService';

export async function POST(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getAuthSession();
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Sign in to register' }, { status: 401 });
  }

  const limitResult = await checkLimit('joinRoom', session.user.id);
  if (!limitResult.ok) {
    return rateLimitResponse(limitResult.retryAfterSec);
  }

  try {
    const { id } = await params;
    const activeSeason = await ensureCurrentSeason();
    await applySeasonResetIfNeeded(session.user.id, activeSeason);

    const user = await db.user.findUnique({
      where: { id: session.user.id },
      select: { id: true, rating: true, rankedRaces: true },
    });

    if (!user) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    if (user.rankedRaces < TOURNAMENT_MIN_RANKED_RACES) {
      return NextResponse.json(
        {
          error: `At least ${TOURNAMENT_MIN_RANKED_RACES} ranked races are required to enter tournaments (anti-smurf rule).`,
        },
        { status: 403 }
      );
    }

    const entry = await db.$transaction(async (tx) => {
      const tournament = await tx.tournament.findUnique({
        where: { id },
        include: { _count: { select: { entries: true } } },
      });

      if (!tournament) {
        throw new Error('NOT_FOUND');
      }
      if (tournament.status !== 'registration' || new Date() >= tournament.registrationClosesAt) {
        throw new Error('CLOSED');
      }
      if (tournament._count.entries >= tournament.size) {
        throw new Error('FULL');
      }

      return tx.tournamentEntry.create({
        data: {
          tournamentId: tournament.id,
          userId: user.id,
          ratingAtEntry: user.rating,
        },
      });
    });

    return NextResponse.json({ ok: true, entry }, { status: 201 });
  } catch (error) {
    const msg = error instanceof Error ? error.message : '';
    if (msg === 'NOT_FOUND') {
      return NextResponse.json({ error: 'Tournament not found' }, { status: 404 });
    }
    if (msg === 'CLOSED') {
      return NextResponse.json({ error: 'Registration is closed' }, { status: 409 });
    }
    if (msg === 'FULL') {
      return NextResponse.json({ error: 'Tournament is full' }, { status: 409 });
    }
    const prismaErr = error as { code?: string };
    if (prismaErr.code === 'P2002') {
      return NextResponse.json({ error: 'You are already registered' }, { status: 409 });
    }
    console.error('POST /api/tournaments/[id]/register error:', error);
    return NextResponse.json({ error: 'Failed to register' }, { status: 500 });
  }
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getAuthSession();
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
  }

  try {
    const { id } = await params;
    const tournament = await db.tournament.findUnique({ where: { id } });
    if (!tournament || tournament.status !== 'registration') {
      return NextResponse.json(
        { error: 'Cannot unregister after registration closes' },
        { status: 409 }
      );
    }

    await db.tournamentEntry.deleteMany({
      where: { tournamentId: id, userId: session.user.id },
    });

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('DELETE /api/tournaments/[id]/register error:', error);
    return NextResponse.json({ error: 'Failed to unregister' }, { status: 500 });
  }
}

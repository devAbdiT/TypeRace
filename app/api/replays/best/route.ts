import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getAuthSession } from '@/lib/auth';

// GET /api/replays/best?hash=... — Fetch user's best replay for a paragraph (with fallback)
export async function GET(req: NextRequest) {
  try {
    const session = await getAuthSession();
    if (!session?.user?.id) {
      return NextResponse.json({ replay: null });
    }

    const hash = req.nextUrl.searchParams.get('hash')?.trim() || '';
    const userId = session.user.id;

    // 1. Try exact paragraphHash match first
    if (hash) {
      const exact = await db.replay.findFirst({
        where: { userId, paragraphHash: hash },
        orderBy: { score: { wpm: 'desc' } },
        include: {
          score: {
            select: { wpm: true, paragraphLength: true, timeTaken: true },
          },
        },
      });

      if (exact) {
        return NextResponse.json({
          replay: {
            id: exact.id,
            scoreId: exact.scoreId,
            samples: exact.samples,
            wpm: exact.score.wpm,
            paragraphLength: exact.score.paragraphLength,
            exactMatch: true,
          },
        });
      }
    }

    // 2. Fallback: user's best replay overall (client uses progress percentage)
    const fallback = await db.replay.findFirst({
      where: { userId },
      orderBy: { score: { wpm: 'desc' } },
      include: {
        score: {
          select: { wpm: true, paragraphLength: true, timeTaken: true },
        },
      },
    });

    if (!fallback) {
      return NextResponse.json({ replay: null });
    }

    return NextResponse.json({
      replay: {
        id: fallback.id,
        scoreId: fallback.scoreId,
        samples: fallback.samples,
        wpm: fallback.score.wpm,
        paragraphLength: fallback.score.paragraphLength,
        exactMatch: false,
      },
    });
  } catch (error) {
    console.error('Error fetching best replay:', error);
    return NextResponse.json({ replay: null }, { status: 500 });
  }
}

import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { db } from '@/lib/db';
import { getAuthSession } from '@/lib/auth';
import { findOrCreatePublicRoom } from '@/lib/matchmaking';
import { usernameSchema } from '@/lib/validation';
import { checkLimit, getClientIp } from '@/lib/rateLimit';
import { parseBody, rateLimitResponse } from '@/lib/apiHelpers';

const matchmakingJoinSchema = z.object({
  username: usernameSchema.optional(),
});

// POST /api/matchmaking/join — Join or create a skill-matched public lobby
export async function POST(req: NextRequest) {
  try {
    // Reuse joinRoom rate limit (20 requests per minute per IP)
    const ip = getClientIp(req);
    const limitResult = await checkLimit('joinRoom', ip);
    if (!limitResult.ok) {
      return rateLimitResponse(limitResult.retryAfterSec);
    }

    const session = await getAuthSession();
    const userId = session?.user?.id ?? null;

    const parsed = await parseBody(req, matchmakingJoinSchema);
    if (!parsed.success) {
      return parsed.response;
    }

    let rating = 1000;
    let username = parsed.data.username || '';

    if (userId) {
      const userRecord = await db.user.findUnique({
        where: { id: userId },
        select: { username: true, rating: true },
      });
      if (userRecord) {
        rating = userRecord.rating;
        username = userRecord.username || username;
      }
    }

    if (!username) {
      username = `Guest-${Math.floor(1000 + Math.random() * 9000)}`;
    }

    const result = await findOrCreatePublicRoom({
      rating,
      username,
      userId,
    });

    return NextResponse.json({
      roomId: result.roomId,
      code: result.code,
      playerId: result.playerId,
      player: result.player,
      joinedExisting: result.joinedExisting,
    });
  } catch (error) {
    console.error('Matchmaking join error:', error);
    return NextResponse.json({ error: 'Failed to join matchmaking' }, { status: 500 });
  }
}

import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getAuthSession } from '@/lib/auth';
import { MODE_CONFIGS, formatModeKey, type GameModeId } from '@/lib/modes';
import { getRandomParagraph } from '@/lib/paragraphs';
import { createRoomSchema } from '@/lib/validation';
import { checkLimit, getClientIp } from '@/lib/rateLimit';
import { parseBody, rateLimitResponse } from '@/lib/apiHelpers';

function generateRoomId() {
  const letters = Math.random().toString(36).substring(2, 6).toUpperCase();
  const numbers = Math.floor(1000 + Math.random() * 9000);
  return letters + '-' + numbers;
}

// POST /api/rooms - Create a room and host player atomically
export async function POST(req: NextRequest) {
  try {
    // 1. Rate Limit FIRST (5 per minute per IP) - cheap, protects database from room creation spam
    const ip = getClientIp(req);
    const limitResult = await checkLimit('createRoom', ip);
    if (!limitResult.ok) {
      return rateLimitResponse(limitResult.retryAfterSec);
    }

    // 2. Validate Input Body (Zod schema) - rejects invalid usernames before touching DB
    const parsed = await parseBody(req, createRoomSchema);
    if (!parsed.success) {
      return parsed.response;
    }

    const { username, difficulty, mode = 'classic', length } = parsed.data;
    const session = await getAuthSession();
    const userId = session?.user?.id ?? null;
    const finalUsername = session?.user?.username || username;

    const roomId = generateRoomId();
    const hostPlayerId = crypto.randomUUID();
    const baseMode = mode as GameModeId;
    const modeKey = formatModeKey(baseMode, length);
    const durationSec = baseMode === 'time' ? (length === 60 ? 60 : 30) : null;
    const paragraph =
      baseMode === 'classic' && difficulty
        ? getRandomParagraph(difficulty)
        : MODE_CONFIGS[baseMode].generateText({ length });

    // 3. Database operation (atomic transaction)
    const [room, player] = await db.$transaction([
      db.room.create({
        data: {
          id: roomId,
          code: roomId,
          paragraph,
          mode: modeKey,
          durationSec,
          status: 'WAITING',
          hostId: hostPlayerId,
        },
      }),
      db.player.create({
        data: {
          id: hostPlayerId,
          name: finalUsername,
          roomId,
          userId,
        },
      }),
    ]);

    return NextResponse.json(
      {
        roomId: room.id,
        playerId: player.id,
        paragraph: room.paragraph,
        player,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error('Error creating room:', error);
    return NextResponse.json({ error: 'Failed to create room' }, { status: 500 });
  }
}

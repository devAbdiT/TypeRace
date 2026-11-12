import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getRandomParagraph } from '@/lib/paragraphs';

function generateRoomId() {
  const letters = Math.random().toString(36).substring(2, 6).toUpperCase();
  const numbers = Math.floor(1000 + Math.random() * 9000);
  return letters + '-' + numbers;
}

// POST /api/rooms - Create a room and its host player atomically
export async function POST(req: NextRequest) {
  try {
    let body: { username?: unknown; name?: unknown; difficulty?: unknown };
    try {
      body = await req.json();
    } catch {
      return NextResponse.json({ error: 'Invalid JSON request body' }, { status: 400 });
    }

    const rawUsername = typeof body.username === 'string' ? body.username : body.name;
    const username = typeof rawUsername === 'string' ? rawUsername.trim() : '';
    const difficulty = typeof body.difficulty === 'string' ? body.difficulty.trim() : undefined;

    if (!username) {
      return NextResponse.json({ error: 'Username is required' }, { status: 400 });
    }

    if (username.length > 30) {
      return NextResponse.json({ error: 'Username must be 30 characters or less' }, { status: 400 });
    }

    const roomId = generateRoomId();
    const hostPlayerId = crypto.randomUUID();
    const paragraph = getRandomParagraph(difficulty);

    const [room, player] = await db.$transaction([
      db.room.create({
        data: {
          id: roomId,
          code: roomId,
          paragraph,
          status: 'WAITING',
          hostId: hostPlayerId,
        },
      }),
      db.player.create({
        data: {
          id: hostPlayerId,
          name: username,
          roomId,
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

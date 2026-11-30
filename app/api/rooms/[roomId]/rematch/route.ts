import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { pusherServer } from '@/lib/pusher';
import { MODE_CONFIGS, getBaseMode } from '@/lib/modes';

function generateRoomId() {
  const letters = Math.random().toString(36).substring(2, 6).toUpperCase();
  const numbers = Math.floor(1000 + Math.random() * 9000);
  return letters + '-' + numbers;
}

// POST /api/rooms/[roomId]/rematch - Creates a fresh room for all players and broadcasts rematch
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ roomId: string }> }
) {
  try {
    const { roomId } = await params;
    const body = await req.json().catch(() => ({}));
    const { playerId } = body;

    const currentRoom = await db.room.findFirst({
      where: {
        OR: [
          { id: roomId },
          { id: roomId.toUpperCase() },
          { code: roomId.toUpperCase() },
        ],
      },
      include: {
        players: true,
      },
    });

    if (!currentRoom) {
      return NextResponse.json({ error: 'Room not found' }, { status: 404 });
    }

    const callingPlayer = currentRoom.players.find((p) => p.id === playerId);
    const newRoomCode = generateRoomId();
    const baseMode = getBaseMode(currentRoom.mode);
    const wordLength =
      currentRoom.mode === 'words-50' ? 50 : currentRoom.mode === 'words-25' ? 25 : undefined;
    const newParagraph = MODE_CONFIGS[baseMode].generateText({ length: wordLength });

    // Map old playerId -> new playerId so each player's local session can update seamlessly
    const playerMap: Record<string, { id: string; name: string }> = {};
    const newPlayersData = currentRoom.players.map((p) => {
      const newId = crypto.randomUUID();
      playerMap[p.id] = { id: newId, name: p.name };
      return {
        id: newId,
        name: p.name,
        userId: p.userId ?? null,
        progress: 0,
        wpm: 0,
        accuracy: 100,
        errors: 0,
        connected: true,
        status: 'WAITING' as const,
      };
    });

    const newHostId =
      (callingPlayer && playerMap[callingPlayer.id]?.id) ||
      (currentRoom.hostId && playerMap[currentRoom.hostId]?.id) ||
      newPlayersData[0]?.id;

    // Create new room and players
    const newRoom = await db.room.create({
      data: {
        id: newRoomCode,
        code: newRoomCode,
        paragraph: newParagraph,
        mode: currentRoom.mode,
        durationSec: currentRoom.durationSec,
        status: 'WAITING',
        hostId: newHostId,
        players: {
          create: newPlayersData,
        },
      },
      include: {
        players: true,
      },
    });

    const rematchPayload = {
      newRoomCode: newRoom.code,
      newRoomId: newRoom.id,
      playerMap,
      hostName: callingPlayer?.name || 'Host',
    };

    // Broadcast rematch event across presence channel to transport everyone simultaneously
    try {
      await pusherServer.trigger(
        `presence-room-${currentRoom.id}`,
        'rematch',
        rematchPayload
      );
    } catch (e) {
      console.warn('Pusher rematch event failed:', e);
    }

    return NextResponse.json({
      success: true,
      newRoomCode: newRoom.code,
      newRoomId: newRoom.id,
      playerMap,
    });
  } catch (error) {
    console.error('Error creating rematch room:', error);
    return NextResponse.json({ error: 'Failed to create rematch' }, { status: 500 });
  }
}

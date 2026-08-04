import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { pusherServer } from '@/lib/pusher';

// POST /api/finish - Finish a race
export async function POST(req: NextRequest) {
  try {
    const { playerId, roomId, wpm, accuracy } = await req.json();

    const finishedAt = new Date();

    const player = await db.player.update({
      where: { id: playerId },
      data: {
        progress: 100,
        wpm,
        accuracy,
        status: 'FINISHED',
        finishedAt,
      },
    });

    const payload = {
      playerId,
      wpm,
      accuracy,
      finishedAt: finishedAt.toISOString(),
    };

    try {
      await pusherServer.trigger(`room-${roomId}`, 'player-finished', payload);
    } catch (e) {
      console.warn('Pusher trigger failed:', e);
    }

    // Check if all players in room are finished
    const roomPlayers = await db.player.findMany({ where: { roomId } });
    const allFinished = roomPlayers.every((p) => p.status === 'FINISHED' || p.progress >= 100);

    if (allFinished) {
      await db.room.update({
        where: { id: roomId },
        data: { status: 'FINISHED' },
      });

      try {
        await pusherServer.trigger(`room-${roomId}`, 'game-over', { roomId });
      } catch (e) {
        console.warn('Pusher trigger failed:', e);
      }
    }

    return NextResponse.json(player);
  } catch (error) {
    console.error('Error finishing race:', error);
    return NextResponse.json({ error: 'Failed to record completion' }, { status: 500 });
  }
}

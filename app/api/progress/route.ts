import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { pusherServer } from '@/lib/pusher';

// POST /api/progress - Update progress real-time
export async function POST(req: NextRequest) {
  try {
    const { playerId, roomId, progress, wpm, accuracy } = await req.json();

    if (!playerId || !roomId) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });
    }

    const updatedPlayer = await db.player.update({
      where: { id: playerId },
      data: {
        progress,
        wpm,
        accuracy,
        status: progress >= 100 ? 'FINISHED' : 'TYPING',
      },
    });

    const payload = {
      playerId,
      progress,
      wpm,
      accuracy,
      status: updatedPlayer.status,
    };

    // Broadcast live typing progress to all room subscribers
    try {
      await pusherServer.trigger(`room-${roomId}`, 'progress-update', payload);
    } catch (e) {
      console.warn('Pusher trigger failed:', e);
    }

    return NextResponse.json(updatedPlayer);
  } catch (error) {
    console.error('Error updating progress:', error);
    return NextResponse.json({ error: 'Failed to update progress' }, { status: 500 });
  }
}

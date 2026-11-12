import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { pusherServer } from '@/lib/pusher';

// POST /api/progress — Broadcast a player's typing progress to all room members
export async function POST(req: NextRequest) {
  try {
    let body: { playerId?: unknown; roomId?: unknown; progress?: unknown; wpm?: unknown; accuracy?: unknown };
    try {
      body = await req.json();
    } catch {
      return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
    }

    const playerId = typeof body.playerId === 'string' ? body.playerId : '';
    const roomId = typeof body.roomId === 'string' ? body.roomId : '';
    const progress = typeof body.progress === 'number' ? body.progress : 0;
    const wpm = typeof body.wpm === 'number' ? body.wpm : 0;
    const accuracy = typeof body.accuracy === 'number' ? body.accuracy : 100;

    if (!playerId || !roomId) {
      return NextResponse.json({ error: 'playerId and roomId are required' }, { status: 400 });
    }

    // Update player stats in PostgreSQL
    const updatedPlayer = await db.player.update({
      where: { id: playerId },
      data: {
        progress: Math.min(100, Math.max(0, progress)),
        wpm,
        accuracy,
        status: progress >= 100 ? 'FINISHED' : 'TYPING',
      },
    });

    // Broadcast to ALL subscribers of this room channel
    // The event name 'progress-update' is what clients listen for
    try {
      await pusherServer.trigger(`room-${roomId}`, 'progress-update', {
        playerId,
        progress: updatedPlayer.progress,
        wpm: updatedPlayer.wpm,
        accuracy: updatedPlayer.accuracy,
        status: updatedPlayer.status,
        name: updatedPlayer.name,
      });
    } catch (e) {
      console.warn('Pusher trigger failed (check credentials):', e);
    }

    return NextResponse.json({ ok: true, player: updatedPlayer });
  } catch (error) {
    console.error('Error updating progress:', error);
    return NextResponse.json({ error: 'Failed to update progress' }, { status: 500 });
  }
}

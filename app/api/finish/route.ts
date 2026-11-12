import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { pusherServer } from '@/lib/pusher';

// POST /api/finish — Mark a player as finished, assign rank, save to leaderboard
export async function POST(req: NextRequest) {
  try {
    let body: { playerId?: unknown; roomId?: unknown; wpm?: unknown; errors?: unknown; timeTaken?: unknown; accuracy?: unknown };
    try {
      body = await req.json();
    } catch {
      return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
    }

    const playerId = typeof body.playerId === 'string' ? body.playerId : '';
    const roomId = typeof body.roomId === 'string' ? body.roomId : '';
    const wpm = typeof body.wpm === 'number' ? body.wpm : 0;
    const errors = typeof body.errors === 'number' ? body.errors : 0;
    const timeTaken = typeof body.timeTaken === 'number' ? body.timeTaken : 0;
    const accuracy = typeof body.accuracy === 'number' ? body.accuracy : 100;

    if (!playerId || !roomId) {
      return NextResponse.json({ error: 'playerId and roomId are required' }, { status: 400 });
    }

    const finishedAt = new Date();

    // Count how many players in this room have already finished — that's our rank
    const finishedCount = await db.player.count({
      where: { roomId, finishedAt: { not: null } },
    });
    const rank = finishedCount + 1; // 1st, 2nd, 3rd...

    // Update the finishing player's record
    const player = await db.player.update({
      where: { id: playerId },
      data: {
        progress: 100,
        wpm,
        accuracy,
        errors,
        status: 'FINISHED',
        finishedAt,
        rank,
      },
    });

    // Persist this result to the global Score leaderboard
    if (wpm > 0) {
      try {
        await db.score.create({
          data: {
            username: player.name,
            wpm,
            accuracy,
            errors,
            paragraphLength: 0, // Caller can pass paragraph.length in body — optional
            timeTaken,
          },
        });
      } catch (e) {
        // Non-fatal: missing Score table (pre-migration) won't break finish flow
        console.warn('Could not write to Score table:', e);
      }
    }

    // Broadcast player-finished to all room clients
    try {
      await pusherServer.trigger(`room-${roomId}`, 'player-finished', {
        playerId,
        name: player.name,
        wpm,
        accuracy,
        errors,
        rank,
        finishedAt: finishedAt.toISOString(),
      });
    } catch (e) {
      console.warn('Pusher player-finished trigger failed:', e);
    }

    // Check if ALL players in the room are now finished
    const unfinishedCount = await db.player.count({
      where: { roomId, finishedAt: null },
    });

    if (unfinishedCount === 0) {
      // Mark the room itself as finished
      await db.room.update({
        where: { id: roomId },
        data: { status: 'FINISHED', finishedAt: new Date() },
      });

      // Fetch final rankings ordered by rank to send in race-finished payload
      const finalRankings = await db.player.findMany({
        where: { roomId },
        orderBy: [{ rank: 'asc' }, { finishedAt: 'asc' }],
        select: { id: true, name: true, wpm: true, accuracy: true, errors: true, rank: true, finishedAt: true },
      });

      try {
        await pusherServer.trigger(`room-${roomId}`, 'game-over', {
          roomId,
          rankings: finalRankings,
        });
      } catch (e) {
        console.warn('Pusher game-over trigger failed:', e);
      }
    }

    return NextResponse.json({
      ok: true,
      rank,
      player,
    });
  } catch (error) {
    console.error('Error finishing race:', error);
    return NextResponse.json({ error: 'Failed to record completion' }, { status: 500 });
  }
}

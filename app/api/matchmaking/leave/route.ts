import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { leavePublicRoom } from '@/lib/matchmaking';
import { mirrorToSpectators } from '@/lib/spectator';
import { parseBody } from '@/lib/apiHelpers';

const leaveSchema = z.object({
  roomId: z.string().trim().min(1, 'roomId is required'),
  playerId: z.string().trim().min(1, 'playerId is required'),
});

// POST /api/matchmaking/leave — Leave a WAITING public lobby cleanly
export async function POST(req: NextRequest) {
  try {
    const parsed = await parseBody(req, leaveSchema);
    if (!parsed.success) {
      return parsed.response;
    }

    const { roomId, playerId } = parsed.data;
    const result = await leavePublicRoom(roomId, playerId);
    await mirrorToSpectators(roomId, true, 'player-left', { playerId });

    return NextResponse.json({ ok: true, ...result });
  } catch (error) {
    console.error('Matchmaking leave error:', error);
    return NextResponse.json({ error: 'Failed to leave room' }, { status: 500 });
  }
}

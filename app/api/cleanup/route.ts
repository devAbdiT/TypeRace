import { NextResponse } from 'next/server';
import { db } from '@/lib/db';

// GET /api/cleanup — Delete stale finished/waiting rooms older than 1 hour.
// Designed to be called by a Vercel cron job defined in vercel.json.
export async function GET() {
  try {
    const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000);

    // deleteMany deletes ALL rows matching the where clause in a single SQL
    // DELETE statement. It returns { count: n } — the number of rows deleted.
    // Unlike delete (which requires a unique field like id and deletes exactly
    // one row), deleteMany works on arbitrary conditions and can delete zero
    // or thousands of rows safely.
    const result = await db.room.deleteMany({
      where: {
        createdAt: { lt: oneHourAgo },
        // We exclude IN_PROGRESS rooms because:
        //   • Players are still actively typing — deleting their room would
        //     break the race mid-game and lose all their progress data.
        //   • The Pusher channel for that room is still alive; orphaning it
        //     causes WebSocket errors on the client.
        //   • A race will naturally transition to FINISHED within minutes,
        //     at which point the next cron run will clean it up.
        status: { not: 'IN_PROGRESS' },
      },
    });

    // Prisma's onDelete: Cascade on the Player model means deleting a Room
    // automatically deletes all Player rows that referenced that roomId —
    // no manual db.player.deleteMany() needed.
    return NextResponse.json({
      deleted: result.count,
      cleanedBefore: oneHourAgo.toISOString(),
    });
  } catch (error) {
    console.error('Cleanup error:', error);
    return NextResponse.json({ error: 'Cleanup failed' }, { status: 500 });
  }
}


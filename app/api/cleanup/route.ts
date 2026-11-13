import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';

// GET /api/cleanup — Delete stale finished/waiting rooms older than 1 hour.
// Protected by CRON_SECRET header to prevent unauthorized public execution.
export async function GET(req: NextRequest) {
  try {
    // Verify CRON_SECRET to ensure only authorized callers (e.g. Vercel Cron) can trigger cleanup
    const cronSecret = process.env.CRON_SECRET;
    if (cronSecret) {
      const authHeader = req.headers.get('authorization');
      const customHeader = req.headers.get('x-cron-secret');
      const bearerExpected = `Bearer ${cronSecret}`;

      if (authHeader !== bearerExpected && customHeader !== cronSecret) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
      }
    }

    const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000);

    // deleteMany deletes ALL rows matching the where clause in a single SQL DELETE
    const result = await db.room.deleteMany({
      where: {
        createdAt: { lt: oneHourAgo },
        status: { not: 'IN_PROGRESS' },
      },
    });

    return NextResponse.json({
      deleted: result.count,
      cleanedBefore: oneHourAgo.toISOString(),
    });
  } catch (error) {
    console.error('Cleanup error:', error);
    return NextResponse.json({ error: 'Cleanup failed' }, { status: 500 });
  }
}

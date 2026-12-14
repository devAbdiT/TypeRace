import { NextResponse } from 'next/server';
import { getAuthSession } from '@/lib/auth';
import { db } from '@/lib/db';

// POST /api/presence/ping - Updates lastSeenAt at most once every 60 seconds per user
export async function POST() {
  const session = await getAuthSession();
  if (!session?.user?.id) {
    return NextResponse.json({ ok: false }, { status: 401 });
  }

  try {
    const now = new Date();
    const cutoff = new Date(now.getTime() - 60_000);

    // Conditional updateMany writes nothing if lastSeenAt is already within the last 60s
    const result = await db.user.updateMany({
      where: {
        id: session.user.id,
        OR: [{ lastSeenAt: null }, { lastSeenAt: { lt: cutoff } }],
      },
      data: { lastSeenAt: now },
    });

    return NextResponse.json({ ok: true, updated: result.count > 0 });
  } catch (error) {
    console.error('POST /api/presence/ping error:', error);
    return NextResponse.json({ ok: false }, { status: 500 });
  }
}

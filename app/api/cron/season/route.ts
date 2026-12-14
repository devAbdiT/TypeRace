import { NextRequest, NextResponse } from 'next/server';
import { ensureCurrentSeason } from '@/lib/seasonService';

// Daily backup Vercel Cron (00:05 UTC) to roll over ended seasons
export async function GET(req: NextRequest) {
  const cronSecret = process.env.CRON_SECRET;
  const authHeader = req.headers.get('authorization');

  if (cronSecret && authHeader !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const season = await ensureCurrentSeason();
    return NextResponse.json({
      ok: true,
      activeSeasonNumber: season.number,
      endsAt: season.endsAt.toISOString(),
    });
  } catch (error) {
    console.error('Season cron error:', error);
    return NextResponse.json({ error: 'Season rollover check failed' }, { status: 500 });
  }
}

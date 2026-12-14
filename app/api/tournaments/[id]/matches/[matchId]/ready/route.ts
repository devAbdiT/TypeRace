import { NextRequest, NextResponse } from 'next/server';
import { getAuthSession } from '@/lib/auth';
import { markPlayerReady, syncTournamentDeadlines } from '@/lib/tournamentService';

export async function POST(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string; matchId: string }> }
) {
  const session = await getAuthSession();
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
  }

  try {
    const { id, matchId } = await params;
    await syncTournamentDeadlines(id);
    const result = await markPlayerReady(id, matchId, session.user.id);
    return NextResponse.json({ ok: true, ...result });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to mark ready';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

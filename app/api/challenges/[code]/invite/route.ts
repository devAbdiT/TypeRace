import { NextRequest, NextResponse } from 'next/server';
import { getAuthSession } from '@/lib/auth';
import { db } from '@/lib/db';
import { areFriendsAndNotBlocked } from '@/lib/friends';
import { challengeInviteSchema } from '@/lib/validation';
import { parseBody } from '@/lib/apiHelpers';
import { pusherServer } from '@/lib/pusher';

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ code: string }> }
) {
  const session = await getAuthSession();
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
  }

  const parsed = await parseBody(req, challengeInviteSchema);
  if (!parsed.success) {
    return parsed.response;
  }

  try {
    const { code } = await params;
    const challenge = await db.challenge.findUnique({
      where: { code: code.toLowerCase() },
    });

    if (!challenge || challenge.expiresAt < new Date()) {
      return NextResponse.json({ error: 'Challenge not found or expired' }, { status: 404 });
    }

    // Verify friendship and ensure neither user has blocked the other
    const allowed = await areFriendsAndNotBlocked(session.user.id, parsed.data.friendId);
    if (!allowed) {
      return NextResponse.json(
        { error: 'You can only invite accepted friends who have not blocked you' },
        { status: 403 }
      );
    }

    const fromUsername = session.user.username || session.user.name || 'A friend';
    await pusherServer.trigger(`private-user-${parsed.data.friendId}`, 'challenge-invite', {
      code: challenge.code,
      fromUsername,
      targetWpm: challenge.targetWpm,
      mode: challenge.mode,
    });

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('POST /api/challenges/[code]/invite error:', error);
    return NextResponse.json({ error: 'Failed to send invite' }, { status: 500 });
  }
}

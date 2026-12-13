import { NextRequest, NextResponse } from 'next/server';
import { getAuthSession } from '@/lib/auth';
import { FriendActionError, sendRequest } from '@/lib/friends';
import { friendRequestSchema } from '@/lib/validation';
import { parseBody, rateLimitResponse } from '@/lib/apiHelpers';
import { checkLimit } from '@/lib/rateLimit';
import { pusherServer } from '@/lib/pusher';

export async function POST(req: NextRequest) {
  const session = await getAuthSession();
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
  }

  const limitResult = await checkLimit('friendRequest', session.user.id);
  if (!limitResult.ok) {
    return rateLimitResponse(limitResult.retryAfterSec);
  }

  const parsed = await parseBody(req, friendRequestSchema);
  if (!parsed.success) {
    return parsed.response;
  }

  try {
    const result = await sendRequest(session.user.id, parsed.data.targetUsername);
    const senderName = session.user.username || session.user.name || 'A racer';

    try {
      if (result.autoAccepted) {
        await Promise.all([
          pusherServer.trigger(`private-user-${result.targetUser.id}`, 'friend-accepted', {
            friendshipId: result.friendship.id,
            username: senderName,
          }),
          pusherServer.trigger(`private-user-${session.user.id}`, 'friend-accepted', {
            friendshipId: result.friendship.id,
            username: result.targetUser.username,
          }),
        ]);
      } else {
        await pusherServer.trigger(`private-user-${result.targetUser.id}`, 'friend-request', {
          friendshipId: result.friendship.id,
          fromUsername: senderName,
        });
      }
    } catch (e) {
      console.warn('Pusher friend notification failed:', e);
    }

    return NextResponse.json(
      {
        ok: true,
        autoAccepted: result.autoAccepted,
        friendshipId: result.friendship.id,
      },
      { status: 201 }
    );
  } catch (error) {
    if (error instanceof FriendActionError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error('POST /api/friends/request error:', error);
    return NextResponse.json({ error: 'Failed to send friend request' }, { status: 500 });
  }
}

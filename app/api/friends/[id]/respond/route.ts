import { NextRequest, NextResponse } from 'next/server';
import { getAuthSession } from '@/lib/auth';
import { FriendActionError, respondToRequest } from '@/lib/friends';
import { friendRespondSchema } from '@/lib/validation';
import { parseBody } from '@/lib/apiHelpers';
import { pusherServer } from '@/lib/pusher';

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getAuthSession();
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
  }

  const parsed = await parseBody(req, friendRespondSchema);
  if (!parsed.success) {
    return parsed.response;
  }

  try {
    const { id } = await params;
    const result = await respondToRequest(session.user.id, id, parsed.data.action);

    if (result.action === 'accept') {
      try {
        await pusherServer.trigger(
          `private-user-${result.friendship.requesterId}`,
          'friend-accepted',
          {
            friendshipId: result.friendship.id,
            username: session.user.username || session.user.name || 'A racer',
          }
        );
      } catch (e) {
        console.warn('Pusher friend-accepted failed:', e);
      }
    }

    return NextResponse.json({ ok: true, action: result.action });
  } catch (error) {
    if (error instanceof FriendActionError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error('POST /api/friends/[id]/respond error:', error);
    return NextResponse.json({ error: 'Failed to respond to request' }, { status: 500 });
  }
}

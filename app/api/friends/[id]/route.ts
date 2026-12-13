import { NextRequest, NextResponse } from 'next/server';
import { getAuthSession } from '@/lib/auth';
import { db } from '@/lib/db';
import { blockUser, FriendActionError, removeFriend } from '@/lib/friends';

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getAuthSession();
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
  }

  try {
    const { id } = await params;
    const action = req.nextUrl.searchParams.get('action');

    if (action === 'block') {
      const friendship = await db.friendship.findUnique({ where: { id } });
      if (!friendship) {
        return NextResponse.json({ error: 'Friendship not found' }, { status: 404 });
      }
      if (
        friendship.requesterId !== session.user.id &&
        friendship.addresseeId !== session.user.id
      ) {
        return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
      }
      const targetUserId =
        friendship.requesterId === session.user.id
          ? friendship.addresseeId
          : friendship.requesterId;

      await blockUser(session.user.id, targetUserId);
      return NextResponse.json({ ok: true, blocked: true });
    }

    await removeFriend(session.user.id, id);
    return NextResponse.json({ ok: true, deleted: true });
  } catch (error) {
    if (error instanceof FriendActionError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error('DELETE /api/friends/[id] error:', error);
    return NextResponse.json({ error: 'Failed to update friendship' }, { status: 500 });
  }
}

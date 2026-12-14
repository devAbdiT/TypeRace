import { NextResponse } from 'next/server';
import { getAuthSession } from '@/lib/auth';
import { listFriends } from '@/lib/friends';

export async function GET() {
  const session = await getAuthSession();
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
  }

  try {
    const data = await listFriends(session.user.id);
    return NextResponse.json(data);
  } catch (error) {
    console.error('GET /api/friends error:', error);
    return NextResponse.json({ error: 'Failed to load friends' }, { status: 500 });
  }
}

import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getAuthSession } from '@/lib/auth';
import { usernameSchema, isReservedUsername } from '@/lib/validation';

// POST /api/user/username — Set or update the authenticated user's unique handle
export async function POST(req: NextRequest) {
  try {
    const session = await getAuthSession();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json().catch(() => ({}));
    const parsed = usernameSchema.safeParse(body.username);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid username' },
        { status: 400 }
      );
    }

    const username = parsed.data;

    if (isReservedUsername(username)) {
      return NextResponse.json(
        { error: 'This username is reserved and cannot be used' },
        { status: 400 }
      );
    }

    // Check case-insensitive uniqueness excluding the current user
    const existing = await db.user.findFirst({
      where: {
        username: {
          equals: username,
          mode: 'insensitive',
        },
        NOT: { id: session.user.id },
      },
      select: { id: true },
    });

    if (existing) {
      return NextResponse.json(
        { error: 'Username is already taken' },
        { status: 409 }
      );
    }

    const updatedUser = await db.user.update({
      where: { id: session.user.id },
      data: { username },
      select: { id: true, username: true, name: true, email: true, image: true },
    });

    return NextResponse.json({ ok: true, user: updatedUser });
  } catch (error) {
    console.error('Error updating username:', error);
    return NextResponse.json({ error: 'Failed to save username' }, { status: 500 });
  }
}

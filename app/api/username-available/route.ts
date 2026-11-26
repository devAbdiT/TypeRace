import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { usernameSchema, isReservedUsername } from '@/lib/validation';

// GET /api/username-available?username=...
export async function GET(req: NextRequest) {
  try {
    const raw = req.nextUrl.searchParams.get('username') || '';
    const parsed = usernameSchema.safeParse(raw);

    if (!parsed.success) {
      return NextResponse.json({
        available: false,
        reason: parsed.error.issues[0]?.message || 'Invalid username format',
      });
    }

    const candidate = parsed.data;

    if (isReservedUsername(candidate)) {
      return NextResponse.json({
        available: false,
        reason: 'This username is reserved',
      });
    }

    const existing = await db.user.findFirst({
      where: {
        username: {
          equals: candidate,
          mode: 'insensitive',
        },
      },
      select: { id: true },
    });

    if (existing) {
      return NextResponse.json({
        available: false,
        reason: 'This username is already taken',
      });
    }

    return NextResponse.json({ available: true });
  } catch (error) {
    console.error('Error checking username availability:', error);
    return NextResponse.json(
      { available: false, reason: 'Failed to check availability' },
      { status: 500 }
    );
  }
}

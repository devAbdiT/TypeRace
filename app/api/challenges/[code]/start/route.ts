import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { getAuthSession } from '@/lib/auth';
import { db } from '@/lib/db';
import { challengeStartSchema, isReservedUsername } from '@/lib/validation';
import { checkLimit, getClientIp } from '@/lib/rateLimit';
import { parseBody, rateLimitResponse } from '@/lib/apiHelpers';

const GUEST_COOKIE_NAME = 'typerace_guest_token';

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ code: string }> }
) {
  const ip = getClientIp(req);
  const limitResult = await checkLimit('challengeStart', ip);
  if (!limitResult.ok) {
    return rateLimitResponse(limitResult.retryAfterSec);
  }

  const parsed = await parseBody(req, challengeStartSchema);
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

    const session = await getAuthSession();
    const userId = session?.user?.id ?? null;

    let guestName: string | null = null;
    let guestToken: string | null = null;
    let shouldSetCookie = false;

    if (!userId) {
      const rawName = parsed.data.guestName?.trim();
      if (!rawName) {
        return NextResponse.json(
          { error: 'Display name is required for guests', fields: { guestName: 'Enter a display name (2-16 chars)' } },
          { status: 400 }
        );
      }
      if (isReservedUsername(rawName)) {
        return NextResponse.json(
          { error: 'Display name is reserved', fields: { guestName: 'This name is reserved' } },
          { status: 400 }
        );
      }
      guestName = rawName;
      guestToken = req.cookies.get(GUEST_COOKIE_NAME)?.value || crypto.randomUUID();
      shouldSetCookie = !req.cookies.get(GUEST_COOKIE_NAME)?.value;
    }

    const attempt = await db.challengeAttempt.create({
      data: {
        challengeId: challenge.id,
        userId,
        guestName,
        guestToken,
        startedAt: new Date(),
      },
    });

    const response = NextResponse.json({
      attemptId: attempt.id,
      paragraph: challenge.paragraph,
      mode: challenge.mode,
      startedAt: attempt.startedAt.toISOString(),
    });

    if (shouldSetCookie && guestToken) {
      response.cookies.set(GUEST_COOKIE_NAME, guestToken, {
        httpOnly: true,
        sameSite: 'lax',
        path: '/',
        maxAge: 60 * 60 * 24 * 30,
      });
    }

    return response;
  } catch (error) {
    console.error('POST /api/challenges/[code]/start error:', error);
    return NextResponse.json({ error: 'Failed to start challenge' }, { status: 500 });
  }
}

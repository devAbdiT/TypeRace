import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { challengeFinishSchema } from '@/lib/validation';
import { parseBody } from '@/lib/apiHelpers';
import { validateResult } from '@/lib/antiCheat';
import { COUNTDOWN_MS } from '@/lib/config';
import { getChallengeLeaderboard } from '@/lib/challenges';
import { pusherServer } from '@/lib/pusher';

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ code: string }> }
) {
  const parsed = await parseBody(req, challengeFinishSchema);
  if (!parsed.success) {
    return parsed.response;
  }

  try {
    const { code } = await params;
    const { attemptId, errors, wpm: clientWpm = 0 } = parsed.data;

    const attempt = await db.challengeAttempt.findUnique({
      where: { id: attemptId },
      include: {
        challenge: true,
        user: { select: { username: true } },
      },
    });

    if (!attempt || attempt.challenge.code !== code.toLowerCase()) {
      return NextResponse.json({ error: 'Challenge attempt not found' }, { status: 404 });
    }

    if (attempt.finishedAt !== null) {
      return NextResponse.json(
        { error: 'This attempt has already been submitted' },
        { status: 409 }
      );
    }

    const finishedAt = new Date();
    // Challenge attempts begin immediately (no 3.5s multiplayer countdown),
    // so offset raceStartedAt by -COUNTDOWN_MS to align validateResult's typingStart.
    const validation = validateResult({
      paragraph: attempt.challenge.paragraph,
      raceStartedAt: attempt.startedAt.getTime() - COUNTDOWN_MS,
      finishedAt: finishedAt.getTime(),
      clientWpm,
      clientErrors: errors,
    });

    if (!validation.valid) {
      await db.challengeAttempt.update({
        where: { id: attempt.id },
        data: {
          finishedAt,
          flagged: true,
        },
      });
      return NextResponse.json(
        { error: 'Result could not be verified' },
        { status: 422 }
      );
    }

    const isCreatorPractice =
      Boolean(attempt.userId && attempt.challenge.creatorId && attempt.userId === attempt.challenge.creatorId);
    const beatTarget = !validation.flagged && validation.wpm > attempt.challenge.targetWpm;

    await db.challengeAttempt.update({
      where: { id: attempt.id },
      data: {
        finishedAt,
        wpm: validation.wpm,
        accuracy: validation.accuracy,
        timeTaken: validation.timeTakenSec,
        flagged: validation.flagged,
        beatTarget,
      },
    });

    // Notify creator if a challenger beat their target
    if (beatTarget && !isCreatorPractice && attempt.challenge.creatorId) {
      const challengerName = attempt.user?.username || attempt.guestName || 'A challenger';
      try {
        await pusherServer.trigger(
          `private-user-${attempt.challenge.creatorId}`,
          'challenge-beaten',
          {
            code: attempt.challenge.code,
            challengerName,
            wpm: validation.wpm,
            targetWpm: attempt.challenge.targetWpm,
          }
        );
      } catch (e) {
        console.warn('Pusher challenge-beaten notification failed:', e);
      }
    }

    const leaderboard = await getChallengeLeaderboard(
      attempt.challenge.id,
      attempt.challenge.creatorId,
      5
    );

    return NextResponse.json({
      ok: true,
      attemptId: attempt.id,
      wpm: validation.wpm,
      accuracy: validation.accuracy,
      timeTaken: validation.timeTakenSec,
      beatTarget,
      isCreatorPractice,
      diff: validation.wpm - attempt.challenge.targetWpm,
      leaderboard,
    });
  } catch (error) {
    console.error('POST /api/challenges/[code]/finish error:', error);
    return NextResponse.json({ error: 'Failed to record challenge attempt' }, { status: 500 });
  }
}

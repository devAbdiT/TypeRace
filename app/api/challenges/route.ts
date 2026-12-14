import { NextRequest, NextResponse } from 'next/server';
import { getAuthSession } from '@/lib/auth';
import { db } from '@/lib/db';
import { createChallengeSchema } from '@/lib/validation';
import { parseBody } from '@/lib/apiHelpers';
import { generateChallengeCode } from '@/lib/challenges';
import { hashParagraph } from '@/lib/replay';

const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

export async function POST(req: NextRequest) {
  const session = await getAuthSession();
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Sign in to create a challenge' }, { status: 401 });
  }

  const parsed = await parseBody(req, createChallengeSchema);
  if (!parsed.success) {
    return parsed.response;
  }

  try {
    let sourceScoreId: string;
    let paragraph: string;
    let paragraphHash: string;
    let mode: string;
    let targetWpm: number;
    let targetAccuracy: number;

    if (parsed.data.scoreId) {
      const score = await db.score.findUnique({
        where: { id: parsed.data.scoreId },
        include: { challenge: true },
      });

      if (!score) {
        return NextResponse.json({ error: 'Score not found' }, { status: 404 });
      }
      if (score.userId !== session.user.id) {
        return NextResponse.json({ error: 'You can only challenge from your own score' }, { status: 403 });
      }
      if (score.flagged || score.isCustom) {
        return NextResponse.json(
          { error: 'Flagged or custom-text scores cannot be turned into challenges' },
          { status: 400 }
        );
      }
      if (!score.paragraph) {
        return NextResponse.json(
          { error: 'This older score does not have a saved paragraph to challenge' },
          { status: 400 }
        );
      }

      // Return existing challenge idempotently if one was already created for this score
      if (score.challenge) {
        return NextResponse.json({
          challenge: score.challenge,
          url: `/c/${score.challenge.code}`,
        });
      }

      sourceScoreId = score.id;
      paragraph = score.paragraph;
      paragraphHash = hashParagraph(score.paragraph);
      mode = score.mode;
      targetWpm = score.wpm;
      targetAccuracy = score.accuracy;
    } else {
      // "Challenge back" from a verified ChallengeAttempt
      const attempt = await db.challengeAttempt.findUnique({
        where: { id: parsed.data.attemptId! },
        include: { challenge: true },
      });

      if (!attempt || !attempt.finishedAt || attempt.wpm === null || attempt.accuracy === null) {
        return NextResponse.json({ error: 'Completed attempt not found' }, { status: 404 });
      }
      if (attempt.userId !== session.user.id) {
        return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
      }
      if (attempt.flagged) {
        return NextResponse.json({ error: 'Flagged attempts cannot create challenges' }, { status: 400 });
      }

      const createdScore = await db.score.create({
        data: {
          username: session.user.username || session.user.name || 'Racer',
          userId: session.user.id,
          wpm: attempt.wpm,
          accuracy: attempt.accuracy,
          errors: 0,
          paragraphLength: attempt.challenge.paragraph.length,
          paragraph: attempt.challenge.paragraph,
          timeTaken: attempt.timeTaken ?? 1,
          mode: attempt.challenge.mode,
          isCustom: false,
          flagged: false,
        },
      });

      sourceScoreId = createdScore.id;
      paragraph = attempt.challenge.paragraph;
      paragraphHash = attempt.challenge.paragraphHash;
      mode = attempt.challenge.mode;
      targetWpm = attempt.wpm;
      targetAccuracy = attempt.accuracy;
    }

    const expiresAt = new Date(Date.now() + SEVEN_DAYS_MS);

    // Retry on rare 8-char code collision
    for (let i = 0; i < 5; i++) {
      const code = generateChallengeCode(8);
      try {
        const challenge = await db.challenge.create({
          data: {
            code,
            creatorId: session.user.id,
            scoreId: sourceScoreId,
            paragraph,
            paragraphHash,
            mode,
            targetWpm,
            targetAccuracy,
            expiresAt,
          },
        });

        return NextResponse.json(
          { challenge, url: `/c/${challenge.code}` },
          { status: 201 }
        );
      } catch (err: unknown) {
        const prismaErr = err as { code?: string };
        if (prismaErr.code === 'P2002') continue;
        throw err;
      }
    }

    return NextResponse.json({ error: 'Could not generate unique challenge code' }, { status: 500 });
  } catch (error) {
    console.error('POST /api/challenges error:', error);
    return NextResponse.json({ error: 'Failed to create challenge' }, { status: 500 });
  }
}

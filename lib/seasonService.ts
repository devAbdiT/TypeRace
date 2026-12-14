import { db } from '@/lib/db';
import { pusherServer } from '@/lib/pusher';
import { badgeForRank, getSeasonWindow, softReset } from '@/lib/season';

export async function ensureCurrentSeason(now: Date = new Date()) {
  let active = await db.season.findFirst({
    where: { status: 'active' },
    orderBy: { number: 'desc' },
  });

  if (!active) {
    const window = getSeasonWindow(now);
    try {
      active = await db.season.create({
        data: {
          number: 1,
          startsAt: window.startsAt,
          endsAt: window.endsAt,
          status: 'active',
        },
      });
    } catch (err: unknown) {
      const prismaErr = err as { code?: string };
      if (prismaErr.code === 'P2002') {
        active = await db.season.findFirst({
          where: { status: 'active' },
          orderBy: { number: 'desc' },
        });
      } else {
        throw err;
      }
    }
  }

  if (active && active.endsAt <= now) {
    const rolled = await rolloverSeason(active, now);
    if (rolled.nextSeason) {
      return rolled.nextSeason;
    }
    const refreshed = await db.season.findFirst({
      where: { status: 'active' },
      orderBy: { number: 'desc' },
    });
    if (refreshed) return refreshed;
  }

  return active!;
}

/**
 * Atomically ends `season`, computes finalRank + badges for all participants,
 * creates the next active season, and notifies the top 10 via Pusher.
 */
export async function rolloverSeason(
  season: { id: string; number: number; endsAt: Date },
  now: Date = new Date()
) {
  const top10Notifications: Array<{ userId: string; rank: number; rating: number }> = [];

  const txResult = await db.$transaction(async (tx) => {
    // Atomic claim: only ONE concurrent request gets count === 1
    const claimed = await tx.season.updateMany({
      where: { id: season.id, status: 'active' },
      data: { status: 'ended' },
    });

    if (claimed.count !== 1) {
      return { rolledOver: false as const, nextSeason: null };
    }

    const standings = await tx.seasonStanding.findMany({
      where: { seasonId: season.id },
      orderBy: [{ rating: 'desc' }, { bestWpm: 'desc' }, { updatedAt: 'asc' }],
    });

    for (let i = 0; i < standings.length; i++) {
      const s = standings[i];
      const finalRank = i + 1;

      await tx.seasonStanding.update({
        where: { id: s.id },
        data: { finalRank },
      });

      const badges = badgeForRank(finalRank, s.races);
      for (const code of badges) {
        await tx.badge.create({
          data: {
            userId: s.userId,
            seasonId: season.id,
            code,
          },
        });
      }

      if (finalRank <= 10) {
        top10Notifications.push({ userId: s.userId, rank: finalRank, rating: s.rating });
      }
    }

    const nextWindow = getSeasonWindow(now);
    const nextSeason = await tx.season.create({
      data: {
        number: season.number + 1,
        startsAt: nextWindow.startsAt,
        endsAt: nextWindow.endsAt,
        status: 'active',
      },
    });

    return { rolledOver: true as const, nextSeason };
  });

  if (txResult.rolledOver && top10Notifications.length > 0) {
    await Promise.allSettled(
      top10Notifications.map((item) =>
        pusherServer.trigger(`private-user-${item.userId}`, 'season-ended', {
          seasonNumber: season.number,
          finalRank: item.rank,
          rating: item.rating,
        })
      )
    );
  }

  return txResult;
}

/**
 * Lazily soft-resets a user's rating when they first visit their profile or play
 * a ranked race in a new season.
 *
 * Why lazy per-user resets scale better:
 * Resetting every user row during rollover would cause massive write amplification
 * and risk serverless timeouts. Doing it per-user on demand spreads writes evenly.
 *
 * Why skipping seasons applies ONE reset (not one per missed season):
 * Comparing `user.ratingSeasonId !== currentSeason.id` ensures a returning player
 * only receives a single soft reset regardless of how many weeks they took off.
 */
export async function applySeasonResetIfNeeded(
  userId: string,
  currentSeason?: { id: string; number: number }
) {
  const season = currentSeason ?? (await ensureCurrentSeason());

  const user = await db.user.findUnique({
    where: { id: userId },
    select: { id: true, rating: true, ratingSeasonId: true },
  });

  if (!user) return null;

  if (user.ratingSeasonId === season.id) {
    return {
      resetApplied: false,
      seasonId: season.id,
      seasonNumber: season.number,
      beforeRating: user.rating,
      afterRating: user.rating,
    };
  }

  // First season ever vs returning from an earlier season
  const isReturningFromPreviousSeason = user.ratingSeasonId !== null;
  const newRating = isReturningFromPreviousSeason ? softReset(user.rating) : user.rating;

  await db.$transaction(async (tx) => {
    await tx.user.update({
      where: { id: user.id },
      data: {
        rating: newRating,
        ratingSeasonId: season.id,
      },
    });

    await tx.seasonStanding.upsert({
      where: {
        seasonId_userId: {
          seasonId: season.id,
          userId: user.id,
        },
      },
      update: {},
      create: {
        seasonId: season.id,
        userId: user.id,
        startRating: newRating,
        rating: newRating,
        peakRating: newRating,
      },
    });
  });

  return {
    resetApplied: isReturningFromPreviousSeason && newRating !== user.rating,
    seasonId: season.id,
    seasonNumber: season.number,
    beforeRating: user.rating,
    afterRating: newRating,
  };
}

import crypto from 'crypto';
import { db } from '@/lib/db';
import { pusherServer } from '@/lib/pusher';
import {
  TOURNAMENT_READY_TIMEOUT_MS,
  TOURNAMENT_ROUND_DEADLINE_MS,
  TOURNAMENT_WINNER_BONUS_ELO,
} from '@/lib/config';
import { advanceWinner, generateBracket } from '@/lib/bracket';
import { getRandomParagraph } from '@/lib/paragraphs';
import { applySeasonResetIfNeeded, ensureCurrentSeason } from '@/lib/seasonService';

function getNextSunday16Utc(now: Date = new Date()): Date {
  const utcDay = now.getUTCDay(); // 0 = Sunday
  const daysUntilSunday = utcDay === 0 ? 0 : 7 - utcDay;
  const candidate = new Date(
    Date.UTC(
      now.getUTCFullYear(),
      now.getUTCMonth(),
      now.getUTCDate() + daysUntilSunday,
      16,
      0,
      0,
      0
    )
  );
  if (candidate.getTime() <= now.getTime()) {
    candidate.setUTCDate(candidate.getUTCDate() + 7);
  }
  return candidate;
}

function generateRoomCode(): string {
  const letters = Math.random().toString(36).substring(2, 6).toUpperCase();
  const numbers = Math.floor(1000 + Math.random() * 9000);
  return `${letters}-${numbers}`;
}

export async function ensureWeeklyTournament(now: Date = new Date()) {
  const nextSunday = getNextSunday16Utc(now);
  const existing = await db.tournament.findFirst({
    where: {
      startsAt: nextSunday,
      status: { in: ['registration', 'running'] },
    },
  });

  if (existing) return existing;

  const activeSeason = await ensureCurrentSeason(now);
  const registrationClosesAt = new Date(nextSunday.getTime() - 10 * 60 * 1000);

  return db.tournament.create({
    data: {
      name: 'Sunday Showdown',
      size: 16,
      mode: 'classic',
      seasonId: activeSeason.id,
      startsAt: nextSunday,
      registrationClosesAt,
      status: 'registration',
    },
  });
}

async function sendRemindersIfDue(
  tournament: {
    id: string;
    name: string;
    status: string;
    startsAt: Date;
    registrationClosesAt: Date;
    remindedClosing: boolean;
    reminded5Min: boolean;
  },
  now: Date
) {
  if (tournament.status !== 'registration') return;

  if (!tournament.remindedClosing && now >= tournament.registrationClosesAt) {
    const claimed = await db.tournament.updateMany({
      where: { id: tournament.id, remindedClosing: false },
      data: { remindedClosing: true },
    });
    if (claimed.count === 1) {
      const entries = await db.tournamentEntry.findMany({
        where: { tournamentId: tournament.id },
        select: { userId: true },
      });
      await Promise.allSettled(
        entries.map((e) =>
          pusherServer.trigger(`private-user-${e.userId}`, 'tournament-reminder', {
            tournamentId: tournament.id,
            message: `${tournament.name} registration has closed — starting in 10 minutes!`,
          })
        )
      );
    }
  }

  const fiveMinBefore = new Date(tournament.startsAt.getTime() - 5 * 60 * 1000);
  if (!tournament.reminded5Min && now >= fiveMinBefore) {
    const claimed = await db.tournament.updateMany({
      where: { id: tournament.id, reminded5Min: false },
      data: { reminded5Min: true },
    });
    if (claimed.count === 1) {
      const entries = await db.tournamentEntry.findMany({
        where: { tournamentId: tournament.id },
        select: { userId: true },
      });
      await Promise.allSettled(
        entries.map((e) =>
          pusherServer.trigger(`private-user-${e.userId}`, 'tournament-reminder', {
            tournamentId: tournament.id,
            message: `${tournament.name} starts in 5 minutes!`,
          })
        )
      );
    }
  }
}

export async function startTournamentIfDue(id: string, now: Date = new Date()) {
  const tournament = await db.tournament.findUnique({
    where: { id },
    include: {
      entries: {
        orderBy: { ratingAtEntry: 'desc' },
      },
    },
  });

  if (!tournament || tournament.status !== 'registration' || now < tournament.startsAt) {
    return tournament;
  }

  const roundDeadline = new Date(now.getTime() + TOURNAMENT_ROUND_DEADLINE_MS);
  const claimed = await db.tournament.updateMany({
    where: { id: tournament.id, status: 'registration' },
    data: {
      status: 'running',
      currentRound: 1,
      roundDeadline,
    },
  });

  if (claimed.count !== 1) {
    return db.tournament.findUnique({ where: { id } });
  }

  // Fewer than 4 registrations -> cancel and notify everyone
  if (tournament.entries.length < 4) {
    await db.tournament.update({
      where: { id: tournament.id },
      data: { status: 'cancelled', currentRound: 0 },
    });
    await Promise.allSettled(
      tournament.entries.map((e) =>
        pusherServer.trigger(`private-user-${e.userId}`, 'tournament-cancelled', {
          tournamentId: tournament.id,
          name: tournament.name,
          reason: 'Fewer than 4 players registered',
        })
      )
    );
    return db.tournament.findUnique({ where: { id } });
  }

  // Seed by ratingAtEntry descending
  const seeded = tournament.entries.map((e, idx) => ({
    id: e.id,
    userId: e.userId,
    seed: idx + 1,
  }));

  const generated = generateBracket(seeded.map((s) => ({ userId: s.userId, seed: s.seed })));
  const readyDeadline = new Date(now.getTime() + TOURNAMENT_READY_TIMEOUT_MS);

  await db.$transaction(async (tx) => {
    for (const s of seeded) {
      await tx.tournamentEntry.update({
        where: { id: s.id },
        data: { seed: s.seed },
      });
    }

    // Create matches from final round down to round 1 so nextMatchId is known immediately
    const maxRound = Math.max(...generated.map((m) => m.round));
    const dbIdByKey = new Map<string, string>();

    for (let r = maxRound; r >= 1; r--) {
      const roundMatches = generated.filter((m) => m.round === r);
      for (const m of roundMatches) {
        const nextMatchId = m.nextMatchKey ? dbIdByKey.get(m.nextMatchKey) ?? null : null;
        const created = await tx.tournamentMatch.create({
          data: {
            tournamentId: tournament.id,
            round: m.round,
            slot: m.slot,
            player1Id: m.player1Id,
            player2Id: m.player2Id,
            winnerId: m.winnerId,
            status: m.status,
            nextMatchId,
            nextSlotSide: m.nextSlotSide,
            readyDeadline: m.status === 'ready' ? readyDeadline : null,
          },
        });
        dbIdByKey.set(m.key, created.id);
      }
    }
  });

  await pusherServer
    .trigger(`tournament-${tournament.id}`, 'bracket-updated', { tournamentId: tournament.id })
    .catch(() => {});

  return db.tournament.findUnique({ where: { id } });
}

export async function completeTournamentMatch(matchId: string, winnerId: string) {
  const now = new Date();
  const claimed = await db.tournamentMatch.updateMany({
    where: {
      id: matchId,
      status: { in: ['ready', 'racing'] },
    },
    data: {
      status: 'done',
      winnerId,
    },
  });

  if (claimed.count !== 1) return { advanced: false };

  const match = await db.tournamentMatch.findUnique({
    where: { id: matchId },
    include: { tournament: true },
  });
  if (!match) return { advanced: false };

  const loserId =
    match.player1Id === winnerId
      ? match.player2Id
      : match.player2Id === winnerId
        ? match.player1Id
        : null;

  await db.$transaction(async (tx) => {
    if (loserId) {
      await tx.tournamentEntry.updateMany({
        where: { tournamentId: match.tournamentId, userId: loserId },
        data: { eliminatedInRound: match.round },
      });
    }

    if (match.nextMatchId) {
      const nextMatch = await tx.tournamentMatch.findUnique({
        where: { id: match.nextMatchId },
      });
      if (nextMatch) {
        const upd = advanceWinner(match, winnerId, nextMatch);
        await tx.tournamentMatch.update({
          where: { id: nextMatch.id },
          data: {
            ...upd,
            ...(upd.status === 'ready'
              ? { readyDeadline: new Date(now.getTime() + TOURNAMENT_READY_TIMEOUT_MS) }
              : {}),
          },
        });
      }

      // Advance tournament.currentRound if all matches in currentRound are done/bye
      const remaining = await tx.tournamentMatch.count({
        where: {
          tournamentId: match.tournamentId,
          round: match.tournament.currentRound,
          status: { in: ['pending', 'ready', 'racing'] },
        },
      });
      if (remaining === 0) {
        await tx.tournament.update({
          where: { id: match.tournamentId },
          data: {
            currentRound: match.tournament.currentRound + 1,
            roundDeadline: new Date(now.getTime() + TOURNAMENT_ROUND_DEADLINE_MS),
          },
        });
      }
    } else {
      // Final match finished -> set placements (1st, 2nd, 3rd for semi-final losers)
      await tx.tournament.update({
        where: { id: match.tournamentId },
        data: { status: 'finished', roundDeadline: null },
      });

      await tx.tournamentEntry.updateMany({
        where: { tournamentId: match.tournamentId, userId: winnerId },
        data: { placement: 1 },
      });

      if (loserId) {
        await tx.tournamentEntry.updateMany({
          where: { tournamentId: match.tournamentId, userId: loserId },
          data: { placement: 2 },
        });
      }

      const semiRound = match.round - 1;
      if (semiRound >= 1) {
        await tx.tournamentEntry.updateMany({
          where: { tournamentId: match.tournamentId, eliminatedInRound: semiRound },
          data: { placement: 3 },
        });
      }
    }
  });

  // If tournament just finished, award season-linked badges + winner +25 Elo bonus
  if (!match.nextMatchId) {
    const activeSeason = await ensureCurrentSeason(now);
    const seasonId = match.tournament.seasonId ?? activeSeason.id;

    const entries = await db.tournamentEntry.findMany({
      where: {
        tournamentId: match.tournamentId,
        placement: { in: [1, 2, 3] },
      },
    });

    for (const entry of entries) {
      const code =
        entry.placement === 1
          ? 'tournament_win'
          : entry.placement === 2
            ? 'tournament_final'
            : 'tournament_semifinal';

      await db.badge
        .upsert({
          where: {
            userId_seasonId_code: { userId: entry.userId, seasonId, code },
          },
          update: {},
          create: { userId: entry.userId, seasonId, code },
        })
        .catch(() => {});
    }

    // Season-safe +25 Elo bonus for the champion
    const resetRes = await applySeasonResetIfNeeded(winnerId, activeSeason);
    if (resetRes) {
      const nextRating = resetRes.afterRating + TOURNAMENT_WINNER_BONUS_ELO;
      await db.user.update({
        where: { id: winnerId },
        data: { rating: nextRating },
      });
    }
  }

  await pusherServer
    .trigger(`tournament-${match.tournamentId}`, 'bracket-updated', {
      tournamentId: match.tournamentId,
    })
    .catch(() => {});

  return { advanced: true };
}

export async function syncTournamentDeadlines(id: string, now: Date = new Date()) {
  let tournament = await db.tournament.findUnique({ where: { id } });
  if (!tournament) return null;

  await sendRemindersIfDue(tournament, now);
  if (tournament.status === 'registration' && now >= tournament.startsAt) {
    tournament = await startTournamentIfDue(id, now);
  }
  if (!tournament || tournament.status !== 'running') return tournament;

  // Check readyDeadline forfeits
  const expiredReady = await db.tournamentMatch.findMany({
    where: {
      tournamentId: id,
      status: 'ready',
      readyDeadline: { lte: now },
    },
  });

  for (const m of expiredReady) {
    if (!m.player1Id && !m.player2Id) continue;
    let winnerId: string | null = null;
    if (m.player1Ready && !m.player2Ready) winnerId = m.player1Id;
    else if (!m.player1Ready && m.player2Ready) winnerId = m.player2Id;
    else if (m.player1Id && m.player2Id) {
      // Neither pressed Ready -> higher seed (lower seed number) advances
      const entries = await db.tournamentEntry.findMany({
        where: { tournamentId: id, userId: { in: [m.player1Id, m.player2Id] } },
      });
      const s1 = entries.find((e) => e.userId === m.player1Id)?.seed ?? 999;
      const s2 = entries.find((e) => e.userId === m.player2Id)?.seed ?? 999;
      winnerId = s1 <= s2 ? m.player1Id : m.player2Id;
    } else {
      winnerId = m.player1Id ?? m.player2Id;
    }
    if (winnerId) {
      await completeTournamentMatch(m.id, winnerId);
    }
  }

  // Check 10-minute roundDeadline -> decide unfinished racing matches by progress
  if (tournament.roundDeadline && now >= tournament.roundDeadline) {
    const racingMatches = await db.tournamentMatch.findMany({
      where: {
        tournamentId: id,
        round: tournament.currentRound,
        status: 'racing',
      },
    });
    for (const m of racingMatches) {
      let winnerId = m.player1Id;
      if (m.roomId) {
        const players = await db.player.findMany({
          where: { roomId: m.roomId },
          orderBy: [{ progress: 'desc' }, { accuracy: 'desc' }],
        });
        if (players[0]?.userId) winnerId = players[0].userId;
      }
      if (winnerId) {
        await completeTournamentMatch(m.id, winnerId);
      }
    }
  }

  return db.tournament.findUnique({ where: { id } });
}

export async function markPlayerReady(tournamentId: string, matchId: string, userId: string) {
  const match = await db.tournamentMatch.findUnique({
    where: { id: matchId },
    include: { tournament: true },
  });

  if (!match || match.tournamentId !== tournamentId) {
    throw new Error('Match not found');
  }
  if (match.status !== 'ready') {
    throw new Error('Match is not awaiting ready check');
  }
  if (match.player1Id !== userId && match.player2Id !== userId) {
    throw new Error('You are not a participant in this match');
  }

  const isP1 = match.player1Id === userId;
  const updated = await db.tournamentMatch.update({
    where: { id: match.id },
    data: isP1 ? { player1Ready: true } : { player2Ready: true },
  });

  if (updated.player1Ready && updated.player2Ready && updated.player1Id && updated.player2Id) {
    const claimed = await db.tournamentMatch.updateMany({
      where: { id: updated.id, status: 'ready' },
      data: { status: 'racing' },
    });

    if (claimed.count === 1) {
      const users = await db.user.findMany({
        where: { id: { in: [updated.player1Id, updated.player2Id] } },
        select: { id: true, username: true },
      });
      const u1 = users.find((u) => u.id === updated.player1Id);
      const u2 = users.find((u) => u.id === updated.player2Id);

      const roomCode = generateRoomCode();
      const paragraph = getRandomParagraph('medium');
      const p1Id = crypto.randomUUID();
      const p2Id = crypto.randomUUID();

      const room = await db.room.create({
        data: {
          id: roomCode,
          code: roomCode,
          paragraph,
          status: 'WAITING',
          mode: match.tournament.mode,
          isPublic: false,
          isRanked: false,
          allowSpectators: true,
          tournamentMatchId: updated.id,
          hostId: p1Id,
          players: {
            create: [
              { id: p1Id, name: u1?.username || 'Player 1', userId: updated.player1Id },
              { id: p2Id, name: u2?.username || 'Player 2', userId: updated.player2Id },
            ],
          },
        },
      });

      await db.tournamentMatch.update({
        where: { id: updated.id },
        data: { roomId: room.id },
      });

      await Promise.allSettled([
        pusherServer.trigger(`private-user-${updated.player1Id}`, 'match-ready', {
          tournamentId,
          matchId: updated.id,
          roomCode: room.code,
          playerId: p1Id,
          username: u1?.username || 'Player 1',
        }),
        pusherServer.trigger(`private-user-${updated.player2Id}`, 'match-ready', {
          tournamentId,
          matchId: updated.id,
          roomCode: room.code,
          playerId: p2Id,
          username: u2?.username || 'Player 2',
        }),
        pusherServer.trigger(`tournament-${tournamentId}`, 'bracket-updated', { tournamentId }),
      ]);

      return { status: 'racing', roomCode: room.code };
    }
  }

  await pusherServer
    .trigger(`tournament-${tournamentId}`, 'bracket-updated', { tournamentId })
    .catch(() => {});

  return { status: 'ready', roomCode: updated.roomId };
}

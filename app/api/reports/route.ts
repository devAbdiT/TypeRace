import { NextRequest, NextResponse } from 'next/server';
import { getAuthSession } from '@/lib/auth';
import { db } from '@/lib/db';
import { reportSchema } from '@/lib/validation';
import { checkLimit, getClientIp } from '@/lib/rateLimit';
import { parseBody, rateLimitResponse } from '@/lib/apiHelpers';
import { pusherServer } from '@/lib/pusher';

const TWENTY_FOUR_HOURS_MS = 24 * 60 * 60 * 1000;

export async function POST(req: NextRequest) {
  const session = await getAuthSession();
  const ip = getClientIp(req);

  // Guests are strictly limited to 2 reports/hour; logged-in users get 5/hour
  const limitResult = session?.user?.id
    ? await checkLimit('reportUser', session.user.id)
    : await checkLimit('reportGuest', ip);

  if (!limitResult.ok) {
    return rateLimitResponse(limitResult.retryAfterSec);
  }

  const parsed = await parseBody(req, reportSchema);
  if (!parsed.success) {
    return parsed.response;
  }

  try {
    const { roomId, reporterPlayerId, targetPlayerId, messageId, reason, details } = parsed.data;

    if (reporterPlayerId === targetPlayerId) {
      return NextResponse.json({ error: 'You cannot report yourself' }, { status: 400 });
    }

    const room = await db.room.findFirst({
      where: {
        OR: [{ id: roomId }, { id: roomId.toUpperCase() }, { code: roomId.toUpperCase() }],
      },
      include: {
        players: {
          where: { id: { in: [reporterPlayerId, targetPlayerId] } },
        },
      },
    });

    if (!room) {
      return NextResponse.json({ error: 'Room not found' }, { status: 404 });
    }

    const reporter = room.players.find((p) => p.id === reporterPlayerId);
    const target = room.players.find((p) => p.id === targetPlayerId);

    if (!reporter || !target) {
      return NextResponse.json({ error: 'Both players must belong to the room' }, { status: 403 });
    }

    // Preserve reported message text inside details so evidence survives room cleanup/scroll
    let combinedDetails = details?.trim() || '';
    if (messageId) {
      const msg = await db.chatMessage.findUnique({ where: { id: messageId } });
      if (msg && msg.roomId === room.id) {
        const snippet = `[Message by ${msg.username}]: "${msg.body}"`;
        combinedDetails = combinedDetails ? `${snippet} — ${combinedDetails}` : snippet;
      }
    }

    let createdReport;
    try {
      createdReport = await db.report.create({
        data: {
          roomId: room.id,
          reporterPlayerId: reporter.id,
          reporterUserId: session?.user?.id ?? reporter.userId ?? null,
          targetPlayerId: target.id,
          targetUserId: target.userId ?? null,
          messageId: messageId ?? null,
          reason,
          details: combinedDetails || null,
        },
      });
    } catch (err: unknown) {
      const prismaErr = err as { code?: string };
      if (prismaErr.code === 'P2002') {
        return NextResponse.json(
          { error: 'You have already reported this player in this room' },
          { status: 409 }
        );
      }
      throw err;
    }

    /**
     * AUTOMATIC MODERATION:
     * Why distinct reporters matter: one angry player must never be able to
     * silence someone on their own. Only when 3 DIFFERENT reporters report the
     * same target within 24 hours do we auto-mute the target for 24 hours.
     */
    if (target.userId) {
      const since = new Date(Date.now() - TWENTY_FOUR_HOURS_MS);
      const recentReports = await db.report.findMany({
        where: {
          targetUserId: target.userId,
          createdAt: { gte: since },
          status: 'open',
        },
        select: { id: true, reporterUserId: true, reporterPlayerId: true },
      });

      const distinctReporters = new Set(
        recentReports.map((r) => r.reporterUserId || `player:${r.reporterPlayerId}`)
      );

      if (distinctReporters.size >= 3) {
        const mutedUntil = new Date(Date.now() + TWENTY_FOUR_HOURS_MS);
        await db.$transaction([
          db.user.update({
            where: { id: target.userId },
            data: { chatMutedUntil: mutedUntil },
          }),
          db.report.updateMany({
            where: { id: { in: recentReports.map((r) => r.id) } },
            data: {
              status: 'actioned',
              actionedAt: new Date(),
              actionTaken: 'auto_mute_24h',
            },
          }),
        ]);

        try {
          await pusherServer.trigger(`private-user-${target.userId}`, 'moderation-notice', {
            message: 'Your chat has been muted for 24 hours due to multiple player reports.',
            mutedUntil: mutedUntil.toISOString(),
          });
        } catch (e) {
          console.warn('Pusher moderation-notice failed:', e);
        }
      }
    }

    return NextResponse.json({ ok: true, reportId: createdReport.id }, { status: 201 });
  } catch (error) {
    console.error('POST /api/reports error:', error);
    return NextResponse.json({ error: 'Failed to submit report' }, { status: 500 });
  }
}

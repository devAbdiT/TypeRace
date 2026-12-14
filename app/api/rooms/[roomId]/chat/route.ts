import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { chatMessageSchema } from '@/lib/validation';
import { isAllowedEmote } from '@/lib/emotes';
import { sanitizeMessage } from '@/lib/wordFilter';
import { checkLimit } from '@/lib/rateLimit';
import { parseBody, rateLimitResponse } from '@/lib/apiHelpers';
import { pusherServer } from '@/lib/pusher';

/**
 * PUSHER FREE-TIER COST ESTIMATE:
 * Pusher Sandbox allows 200,000 messages/day. A single broadcast to a 6-player
 * presence room counts as 6 delivered messages (1 * 6). Even with 100 active
 * 6-player rooms averaging 25 chat/emote messages per race, that is
 * 100 * 25 * 6 = 15,000 messages/day (~7.5% of the free daily quota),
 * well protected by the 30/min text and 1/3s emote rate limits below.
 */

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ roomId: string }> }
) {
  try {
    const { roomId } = await params;
    const room = await db.room.findFirst({
      where: {
        OR: [{ id: roomId }, { id: roomId.toUpperCase() }, { code: roomId.toUpperCase() }],
      },
      select: { id: true },
    });

    if (!room) {
      return NextResponse.json({ error: 'Room not found' }, { status: 404 });
    }

    const messages = await db.chatMessage.findMany({
      where: { roomId: room.id },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });

    return NextResponse.json({
      messages: messages.reverse().map((m) => ({
        id: m.id,
        playerId: m.playerId,
        username: m.username,
        kind: m.kind,
        body: m.body,
        createdAt: m.createdAt.toISOString(),
      })),
    });
  } catch (error) {
    console.error('GET /api/rooms/[roomId]/chat error:', error);
    return NextResponse.json({ error: 'Failed to load chat' }, { status: 500 });
  }
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ roomId: string }> }
) {
  const parsed = await parseBody(req, chatMessageSchema);
  if (!parsed.success) {
    return parsed.response;
  }

  try {
    const { roomId } = await params;
    const { playerId, kind, body } = parsed.data;

    const room = await db.room.findFirst({
      where: {
        OR: [{ id: roomId }, { id: roomId.toUpperCase() }, { code: roomId.toUpperCase() }],
      },
      include: {
        players: {
          where: { id: playerId },
          include: {
            user: {
              select: { id: true, chatMutedUntil: true },
            },
          },
        },
      },
    });

    if (!room) {
      return NextResponse.json({ error: 'Room not found' }, { status: 404 });
    }

    const player = room.players[0];
    if (!player) {
      return NextResponse.json({ error: 'You are not a player in this room' }, { status: 403 });
    }

    // Text chat is disabled during countdown/active race; emotes remain allowed
    if ((room.status === 'COUNTDOWN' || room.status === 'IN_PROGRESS') && kind === 'text') {
      return NextResponse.json(
        { error: 'Text chat is disabled during the race; emotes are allowed.' },
        { status: 403 }
      );
    }

    // Enforce user mute status (muted players can still read chat via GET/Pusher)
    if (player.user?.chatMutedUntil && player.user.chatMutedUntil > new Date()) {
      return NextResponse.json(
        {
          error: `You are muted from chatting until ${player.user.chatMutedUntil.toLocaleString()}.`,
        },
        { status: 403 }
      );
    }

    // Rate limiting via Upstash Redis
    if (kind === 'emote') {
      const emoteLimit = await checkLimit('chatEmote', playerId);
      if (!emoteLimit.ok) {
        return rateLimitResponse(emoteLimit.retryAfterSec);
      }
    } else {
      const burstBucket = player.userId ? 'chatTextBurst' : 'chatGuestBurst';
      const burstLimit = await checkLimit(burstBucket, playerId);
      if (!burstLimit.ok) {
        return rateLimitResponse(burstLimit.retryAfterSec);
      }
      const minLimit = await checkLimit('chatTextMinute', playerId);
      if (!minLimit.ok) {
        return rateLimitResponse(minLimit.retryAfterSec);
      }
    }

    let cleanBody = body.trim();
    if (kind === 'emote') {
      if (!isAllowedEmote(cleanBody)) {
        return NextResponse.json({ error: 'Invalid emote code' }, { status: 400 });
      }
    } else {
      const sanitized = sanitizeMessage(cleanBody);
      if (!sanitized.ok) {
        return NextResponse.json(
          { error: sanitized.reason || 'Message not allowed' },
          { status: 400 }
        );
      }
      cleanBody = sanitized.text;
    }

    const saved = await db.chatMessage.create({
      data: {
        roomId: room.id,
        playerId: player.id,
        userId: player.userId,
        username: player.name,
        kind,
        body: cleanBody,
      },
    });

    const payload = {
      id: saved.id,
      playerId: saved.playerId,
      username: saved.username,
      kind: saved.kind,
      body: saved.body,
      createdAt: saved.createdAt.toISOString(),
    };

    try {
      await pusherServer.trigger(`presence-room-${room.id}`, 'chat-message', payload);
    } catch (e) {
      console.warn('Pusher chat-message trigger failed:', e);
    }

    return NextResponse.json({ ok: true, message: payload }, { status: 201 });
  } catch (error) {
    console.error('POST /api/rooms/[roomId]/chat error:', error);
    return NextResponse.json({ error: 'Failed to send message' }, { status: 500 });
  }
}

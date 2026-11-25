import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { pusherServer } from '@/lib/pusher';

export async function POST(req: NextRequest) {
  try {
    const rawBody = await req.text();
    const headers: Record<string, string> = {};
    req.headers.forEach((value, key) => {
      headers[key.toLowerCase()] = value;
    });

    const webhook = pusherServer.webhook({ headers, rawBody });

    // Validate Pusher HMAC signature
    if (!webhook.isValid()) {
      return NextResponse.json({ error: 'Invalid webhook signature' }, { status: 401 });
    }

    const events = webhook.getEvents();
    const webhookTime = new Date(webhook.getTime());

    for (const event of events) {
      const { name, user_id, channel } = event as {
        name: string;
        user_id?: string;
        channel: string;
      };

      if (!user_id || !channel.startsWith('presence-room-')) continue;

      if (name === 'member_removed') {
        const existingPlayer = await db.player.findUnique({
          where: { id: user_id },
          select: { lastSeenAt: true },
        });

        // Prevent race condition: only mark disconnected if no newer activity has happened
        if (existingPlayer && existingPlayer.lastSeenAt <= webhookTime) {
          await db.player.update({
            where: { id: user_id },
            data: {
              connected: false,
              lastSeenAt: webhookTime,
            },
          });
        }
      } else if (name === 'member_added') {
        await db.player.update({
          where: { id: user_id },
          data: {
            connected: true,
            lastSeenAt: webhookTime,
          },
        }).catch(() => {
          // Ignore if player is not yet committed in database
        });
      }
    }

    return NextResponse.json({ received: true });
  } catch (error) {
    console.error('Pusher webhook error:', error);
    return NextResponse.json({ error: 'Webhook processing failed' }, { status: 500 });
  }
}


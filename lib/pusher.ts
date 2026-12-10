import PusherServer from 'pusher';
import PusherClient from 'pusher-js';
import { log } from '@/lib/logger';

// ─── SERVER-SIDE INSTANCE ─────────────────────────────────────────────────────
// Used ONLY inside Next.js API routes (Node.js runtime) to trigger events.
// This imports the 'pusher' npm package — it communicates with Pusher's HTTP API
// using your secret credentials and must NEVER be shipped to the browser.
export const pusherServer = new PusherServer({
  appId: process.env.PUSHER_APP_ID!,
  key: process.env.PUSHER_KEY!,
  secret: process.env.PUSHER_SECRET!,
  cluster: process.env.PUSHER_CLUSTER!,
  useTLS: true, // Encrypt all HTTP calls to Pusher with TLS (HTTPS)
});

// ─── FREE-TIER USAGE GUARD RAIL ───────────────────────────────────────────────
// Track messages sent per race channel in-memory (capped at 500 channels) so
// we get an early warning in Vercel logs if a race sends excessive updates.
const PUSHER_RACE_WARN_THRESHOLD = 150;
const channelMessageCounts = new Map<string, number>();

export async function triggerPusherEvent(
  channel: string,
  event: string,
  data: unknown
): Promise<void> {
  const count = (channelMessageCounts.get(channel) ?? 0) + 1;
  if (channelMessageCounts.size >= 500 && !channelMessageCounts.has(channel)) {
    const oldestKey = channelMessageCounts.keys().next().value;
    if (oldestKey) channelMessageCounts.delete(oldestKey);
  }
  channelMessageCounts.set(channel, count);

  if (count === PUSHER_RACE_WARN_THRESHOLD) {
    log.warn('pusher', 'Pusher messages per race exceeded threshold', {
      channel,
      count,
      threshold: PUSHER_RACE_WARN_THRESHOLD,
    });
  }

  await pusherServer.trigger(channel, event, data);
}

// ─── CLIENT-SIDE SINGLETON ────────────────────────────────────────────────────
// Used ONLY in React components (browser runtime) to subscribe to channels.
// This imports 'pusher-js' — it opens a persistent WebSocket connection
// to Pusher servers using ONLY the public key (no secret exposed).
// We create ONE shared instance and reuse it across the app to avoid
// opening multiple WebSocket connections for the same user.
let pusherClientInstance: PusherClient | null = null;

export function getPusherClient(): PusherClient {
  if (pusherClientInstance) return pusherClientInstance;

  pusherClientInstance = new PusherClient(
    process.env.NEXT_PUBLIC_PUSHER_KEY!,
    {
      cluster: process.env.NEXT_PUBLIC_PUSHER_CLUSTER!,
      authEndpoint: '/api/pusher-auth',
      channelAuthorization: {
        endpoint: '/api/pusher-auth',
        transport: 'ajax',
        paramsProvider: () => {
          if (typeof window !== 'undefined') {
            try {
              const session = localStorage.getItem('typerace-session');
              if (session) {
                const parsed = JSON.parse(session);
                return {
                  playerId: parsed.playerId || '',
                  username: parsed.username || '',
                };
              }
            } catch {
              // Ignore parse errors
            }
          }
          return {};
        },
      },
    }
  );

  return pusherClientInstance;
}

// Direct named export for convenience (same singleton)
export const pusherClient = {
  subscribe: (channelName: string) => getPusherClient().subscribe(channelName),
  unsubscribe: (channelName: string) => getPusherClient().unsubscribe(channelName),
};

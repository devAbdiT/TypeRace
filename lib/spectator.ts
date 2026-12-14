import { pusherServer } from '@/lib/pusher';

/**
 * PUSHER SPECTATOR COST ESTIMATE & CAP:
 * Spectators subscribe to `spectate-{roomId}` (a public read-only channel with
 * client events disabled so spectators cannot publish).
 * Each snapshot is delivered once per connected spectator:
 *   90 snapshots (45s race @ 500ms) * 20 spectators = 1,800 messages/race (~0.9% of 200k/day).
 * We cap spectator snapshot broadcasts at 300 per race (~2.5 minutes @ 500ms)
 * to protect free-tier Pusher quotas during long idle lobbies.
 */
export const MAX_SPECTATOR_SNAPSHOTS_PER_RACE = 300;

export interface SpectatePlayer {
  id: string;
  username: string;
  progress: number;
  wpm: number;
  finished: boolean;
  rank: number | null;
  connected: boolean;
}

export async function mirrorToSpectators(
  roomId: string,
  allowSpectators: boolean,
  event: string,
  payload: unknown
): Promise<void> {
  if (!allowSpectators) return;
  try {
    await pusherServer.trigger(`spectate-${roomId}`, event, payload);
  } catch (e) {
    console.warn(`Spectator mirror (${event}) failed:`, e);
  }
}

import { db } from '@/lib/db';

export interface LiveRoomSummary {
  id: string;
  code: string;
  status: string;
  mode: string;
  avgRating: number;
  playerCount: number;
  maxPlayers: number;
  elapsedSec: number;
}

export async function getLivePublicRooms(): Promise<LiveRoomSummary[]> {
  const rooms = await db.room.findMany({
    where: {
      isPublic: true,
      allowSpectators: true,
      status: { in: ['WAITING', 'COUNTDOWN', 'IN_PROGRESS'] },
    },
    include: {
      players: {
        select: { id: true },
      },
    },
    orderBy: [{ avgRating: 'desc' }, { createdAt: 'desc' }],
    take: 30,
  });

  const now = Date.now();
  return rooms
    .filter((r) => {
      if (r.status === 'IN_PROGRESS' || r.status === 'COUNTDOWN') return true;
      return r.status === 'WAITING' && r.players.length >= 2;
    })
    .sort((a, b) => (b.avgRating ?? 1000) - (a.avgRating ?? 1000))
    .map((r) => ({
      id: r.id,
      code: r.code,
      status: r.status,
      mode: r.mode,
      avgRating: r.avgRating ?? 1000,
      playerCount: r.players.length,
      maxPlayers: r.maxPlayers,
      elapsedSec: r.startedAt
        ? Math.max(0, Math.floor((now - new Date(r.startedAt).getTime()) / 1000))
        : 0,
    }));
}

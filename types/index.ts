export type RoomStatus = 'WAITING' | 'COUNTDOWN' | 'IN_PROGRESS' | 'FINISHED';
export type PlayerStatus = 'WAITING' | 'TYPING' | 'FINISHED';

export interface Player {
  id: string;
  name: string;
  roomId: string;
  userId?: string | null;
  user?: {
    id: string;
    username?: string | null;
    rating: number;
    rankedRaces?: number;
  } | null;
  progress: number; // 0 to 100
  wpm: number;
  accuracy: number;
  errors?: number;
  rank?: number | null;
  flagged?: boolean;
  serverWpm?: number | null;
  serverAccuracy?: number | null;
  connected?: boolean;
  lastSeenAt?: string | Date;
  status: PlayerStatus;
  finishedAt?: string | Date | null;
  joinedAt: string | Date;
}

export interface RatingChange {
  id: string;
  userId: string;
  roomId: string;
  before: number;
  after: number;
  delta: number;
  createdAt: string | Date;
}

export interface Room {
  id: string;
  code: string;
  paragraph: string;
  status: RoomStatus;
  mode?: string;
  durationSec?: number | null;
  textSource?: string;
  language?: string | null;
  author?: string | null;
  isCustom?: boolean;
  allowSpectators?: boolean;
  isPublic?: boolean;
  isRanked?: boolean;
  autoStartAt?: string | Date | null;
  avgRating?: number | null;
  maxPlayers?: number;
  hostId?: string | null;
  startedAt?: string | Date | null;
  finishedAt?: string | Date | null;
  createdAt: string | Date;
  updatedAt: string | Date;
  players: Player[];
  ratingChanges?: RatingChange[];
}

export interface Score {
  id: string;
  username: string;
  wpm: number;
  accuracy: number;
  errors: number;
  paragraphLength: number;
  timeTaken: number;
  flagged?: boolean;
  createdAt: string | Date;
}

export interface ProgressUpdatePayload {
  playerId: string;
  progress: number;
  wpm: number;
  accuracy: number;
}

export interface PlayerFinishedPayload {
  playerId: string;
  wpm: number;
  accuracy: number;
  finishedAt: string;
}

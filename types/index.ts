export type RoomStatus = 'WAITING' | 'COUNTDOWN' | 'IN_PROGRESS' | 'FINISHED';
export type PlayerStatus = 'WAITING' | 'TYPING' | 'FINISHED';

export interface Player {
  id: string;
  name: string;
  roomId: string;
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

export interface Room {
  id: string;
  code: string;
  paragraph: string;
  status: RoomStatus;
  hostId?: string | null;
  startedAt?: string | Date | null;
  finishedAt?: string | Date | null;
  createdAt: string | Date;
  updatedAt: string | Date;
  players: Player[];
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

import { z } from 'zod';
import { containsBlockedWord } from '@/lib/wordFilter';

/**
 * Username validation rule:
 * - trim(): strips leading and trailing whitespace
 * - min(2): prevents empty or single-character names
 * - max(16): keeps UI badges and leaderboards compact and readable
 * - regex(/^[a-zA-Z0-9 _-]+$/): allows letters, numbers, spaces, underscores, and dashes only.
 *   SECURITY NOTE: Disallowing characters like '<', '>', '/', '"', and '\'' blocks HTML injection
 *   and script tags (e.g. `<script>`) at the door before text can reach the database or other clients.
 */
export const RESERVED_USERNAMES = new Set([
  'admin',
  'typerace',
  'support',
  'moderator',
  'mod',
  'system',
  'root',
  'api',
  'signin',
  'onboarding',
  'settings',
  'leaderboard',
  'profile',
  'room',
]);

export function isReservedUsername(name: string): boolean {
  return RESERVED_USERNAMES.has(name.trim().toLowerCase());
}

export const usernameSchema = z
  .string()
  .trim()
  .min(2, 'Username must be at least 2 characters')
  .max(16, 'Username must be at most 16 characters')
  .regex(
    /^[a-zA-Z0-9 _-]+$/,
    'Username can only contain letters, numbers, spaces, underscores, and dashes'
  )
  .refine((val) => !containsBlockedWord(val), 'Username contains inappropriate language');

/**
 * Room ID validation rule:
 * Must strictly match 4 uppercase letters, a dash, and 4 digits (e.g. FAST-7392).
 * Prevents invalid room lookups and SQL injection attempts.
 */
export const roomIdSchema = z
  .string()
  .trim()
  .toUpperCase()
  .regex(
    /^[A-Z]{4}-[0-9]{4}$/,
    'Room code must match the format XXXX-0000 (e.g. FAST-7392)'
  );

/**
 * Player ID validation rule:
 * Standard UUID format assigned on creation.
 */
export const playerIdSchema = z
  .string()
  .trim()
  .uuid('Invalid Player ID format');

/**
 * 1. POST /api/rooms - Create Room
 * Validates username and optional difficulty level.
 */
export const createRoomSchema = z.object({
  username: usernameSchema,
  difficulty: z.enum(['easy', 'medium', 'hard']).optional(),
  mode: z.enum(['classic', 'words', 'time', 'hard', 'amharic']).optional(),
  length: z.number().int().min(10).max(120).optional(),
  textSource: z.enum(['random', 'custom', 'quotes', 'code']).optional(),
  customText: z.string().optional(),
  language: z.enum(['javascript', 'python', 'cpp']).optional(),
});

/**
 * 2. POST /api/players - Join Room
 * Validates the targeted room code and the joining player's username.
 */
export const joinRoomSchema = z.object({
  roomId: roomIdSchema,
  username: usernameSchema,
});

/**
 * 3. POST /api/progress - Live Typing Progress
 * Validates integer bounds:
 * - progress: 0 to 100% (floats are disallowed; must be integer percent)
 * - wpm: 0 to 300 (caps impossible client-reported values before referee checks)
 */
export const progressSchema = z.object({
  roomId: z.string().min(1, 'Room ID is required'),
  playerId: playerIdSchema,
  progress: z
    .number()
    .int('Progress must be an integer')
    .min(0, 'Progress cannot be negative')
    .max(100, 'Progress cannot exceed 100'),
  wpm: z
    .number()
    .int('WPM must be an integer')
    .min(0, 'WPM cannot be negative')
    .max(300, 'WPM exceeds maximum limit of 300'),
});

/**
 * 4. POST /api/finish - Finish Race
 * Validates:
 * - errors: integer 0 to 2000 (handles any reasonable keystroke error count without overflow)
 * - wpm: optional client WPM for server referee comparison
 */
export const keyStatEntrySchema = z.object({
  hits: z.number().int().min(0).max(10000),
  misses: z.number().int().min(0).max(10000),
  totalMs: z.number().min(0).max(3600000),
});

export const keyStatsSchema = z
  .record(z.string().min(1).max(4), keyStatEntrySchema)
  .refine((obj) => Object.keys(obj).length <= 100, {
    message: 'keyStats cannot exceed 100 unique keys',
  });

export type KeyStatEntry = z.infer<typeof keyStatEntrySchema>;
export type KeyStatsMap = z.infer<typeof keyStatsSchema>;

export const replaySampleSchema = z.tuple([
  z.number().int().min(0).max(3600000),
  z.number().int().min(0).max(10000),
]);

export const replaySamplesSchema = z
  .array(replaySampleSchema)
  .max(1500, 'Replay cannot exceed 1500 samples');

export type ReplaySample = z.infer<typeof replaySampleSchema>;

export const finishSchema = z.object({
  roomId: z.string().min(1, 'Room ID is required'),
  playerId: playerIdSchema,
  errors: z
    .number()
    .int('Errors must be an integer')
    .min(0, 'Errors cannot be negative')
    .max(2000, 'Errors count cannot exceed 2000'),
  wpm: z
    .number()
    .int('WPM must be an integer')
    .min(0)
    .max(300)
    .optional(),
  correctChars: z.number().int().min(0).max(5000).optional(),
  keyStats: keyStatsSchema.optional(),
  replay: replaySamplesSchema.optional(),
});

export type CreateRoomInput = z.infer<typeof createRoomSchema>;
export type JoinRoomInput = z.infer<typeof joinRoomSchema>;
export type ProgressInput = z.infer<typeof progressSchema>;
export type FinishInput = z.infer<typeof finishSchema>;

// ─── Friends & Challenges Validation ──────────────────────────────────────────

export const friendRequestSchema = z.object({
  targetUsername: usernameSchema,
});

export const friendRespondSchema = z.object({
  action: z.enum(['accept', 'decline']),
});

export const createChallengeSchema = z
  .object({
    scoreId: z.string().min(1).optional(),
    attemptId: z.string().min(1).optional(),
  })
  .refine((d) => Boolean(d.scoreId || d.attemptId), {
    message: 'Either scoreId or attemptId is required',
  });

export const challengeInviteSchema = z.object({
  friendId: z.string().min(1, 'Friend ID is required'),
});

export const challengeStartSchema = z.object({
  guestName: usernameSchema.optional(),
});

export const challengeFinishSchema = z.object({
  attemptId: z.string().min(1, 'Attempt ID is required'),
  errors: z.number().int().min(0).max(2000),
  wpm: z.number().int().min(0).max(300).optional(),
});

// ─── Chat & Moderation Validation ─────────────────────────────────────────────

export const chatMessageSchema = z.object({
  playerId: playerIdSchema,
  kind: z.enum(['text', 'emote']),
  body: z.string().min(1, 'Message cannot be empty').max(200, 'Message cannot exceed 200 characters'),
});

export const reportSchema = z.object({
  roomId: z.string().min(1, 'Room ID is required'),
  reporterPlayerId: playerIdSchema,
  targetPlayerId: playerIdSchema,
  messageId: z.string().min(1).optional(),
  reason: z.enum(['harassment', 'spam', 'inappropriate_name', 'cheating', 'other']),
  details: z.string().trim().max(300, 'Details cannot exceed 300 characters').optional(),
});

export const adminReportActionSchema = z.object({
  action: z.enum(['dismiss', 'mute_24h', 'mute_7d']),
});

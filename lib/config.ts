// Duration (in milliseconds) of the 3-2-1-GO countdown before players can start typing.
export const COUNTDOWN_MS = 3500;

// Maximum plausible human typing speed in WPM (world record is ~216 WPM, so 250 adds a safety margin).
export const MAX_HUMAN_WPM = 250;

// Maximum plausible Amharic typing speed in space-separated words per minute.
// Because one Ethiopic fidel represents an entire syllable rather than a single letter,
// Amharic WPM is measured in real space-separated words, which has a lower ceiling than Latin chars/5.
export const MAX_AMHARIC_WPM = 140;

// Maximum allowed relative difference (15%) between client-reported WPM and server-calculated WPM before flagging.
export const CLIENT_WPM_TOLERANCE = 0.15;

// Minimum plausible completion time (in seconds) so very short paragraphs can never yield a 0-second minimum.
export const MIN_FINISH_SEC = 0.5;

// Maximum total race duration (2 minutes) before forcing completion with DNF for unfinished players.
export const RACE_MAX_MS = 120000;

// Grace period (30 seconds) allowed after the first finisher crosses the line before race auto-finalizes.
export const FINISH_GRACE_MS = 30000;

// Maximum lobby inactivity age (1 hour) before automated cleanup deletes abandoned rooms.
export const LOBBY_MAX_AGE_MS = 3600000;

// Offline threshold (15 seconds) before host role is automatically transferred to another connected player.
export const HOST_TIMEOUT_MS = 15000;

// Competitive season duration in days (7 days = weekly seasons).
export const SEASON_LENGTH_DAYS = 7;

// UTC day of week a season starts (1 = Monday 00:00 UTC).
export const SEASON_START_WEEKDAY = 1;

// Center rating toward which all players soft-reset at the start of a new season.
export const RATING_MEAN = 1000;

// Fraction of distance from RATING_MEAN kept after a soft reset (0.5 = keep half).
export const SOFT_RESET_KEEP = 0.5;

// Anti-smurf gate: minimum ranked races required to register for a tournament.
export const TOURNAMENT_MIN_RANKED_RACES = 5;

// Time allowed (90s) for both players to press Ready once a tournament match is ready.
export const TOURNAMENT_READY_TIMEOUT_MS = 90000;

// Maximum duration (10 minutes) for a tournament round before progress decides unfinished matches.
export const TOURNAMENT_ROUND_DEADLINE_MS = 600000;

// Bonus Elo rating awarded to a tournament champion.
export const TOURNAMENT_WINNER_BONUS_ELO = 25;





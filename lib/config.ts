// Duration (in milliseconds) of the 3-2-1-GO countdown before players can start typing.
export const COUNTDOWN_MS = 3500;

// Maximum plausible human typing speed in WPM (world record is ~216 WPM, so 250 adds a safety margin).
export const MAX_HUMAN_WPM = 250;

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



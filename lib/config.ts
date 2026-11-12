// Duration (in milliseconds) of the 3-2-1-GO countdown before players can start typing.
export const COUNTDOWN_MS = 3500;

// Maximum plausible human typing speed in WPM (world record is ~216 WPM, so 250 adds a safety margin).
export const MAX_HUMAN_WPM = 250;

// Maximum allowed relative difference (15%) between client-reported WPM and server-calculated WPM before flagging.
export const CLIENT_WPM_TOLERANCE = 0.15;

// Minimum plausible completion time (in seconds) so very short paragraphs can never yield a 0-second minimum.
export const MIN_FINISH_SEC = 0.5;


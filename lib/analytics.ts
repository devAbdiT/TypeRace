import { track } from '@vercel/analytics';

/**
 * Bucket raw WPM into privacy-safe ranges so we never send exact/identifying metrics.
 */
export function getWpmBucket(wpm: number): string {
  if (wpm < 20) return '0-20';
  if (wpm < 40) return '20-40';
  if (wpm < 60) return '40-60';
  if (wpm < 80) return '60-80';
  if (wpm < 100) return '80-100';
  if (wpm < 120) return '100-120';
  return '120+';
}

export function trackRoomCreated(mode: string) {
  track('room_created', { mode });
}

export function trackRaceStarted(players: number) {
  track('race_started', { players });
}

export function trackRaceFinished(wpm: number, mode: string) {
  track('race_finished', { wpmBucket: getWpmBucket(wpm), mode });
}

export function trackQuickMatchJoined() {
  track('quick_match_joined');
}

export function trackDailyCompleted(wpm: number) {
  track('daily_completed', { wpmBucket: getWpmBucket(wpm) });
}

export function trackSignupCompleted() {
  track('signup_completed');
}

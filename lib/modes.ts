import { getRandomParagraph, getRandomHardParagraph, getRandomAmharicParagraph } from '@/lib/paragraphs';
import { generateWords } from '@/lib/wordLists';

export type GameModeId = 'classic' | 'words' | 'time' | 'hard' | 'amharic';

export interface ModeConfig {
  id: GameModeId;
  label: string;
  description: string;
  endCondition: 'complete' | 'timer';
  scoringRule: string;
  defaultLength?: number;
  lengthOptions?: number[];
  generateText: (options?: { length?: number }) => string;
}

export const MODE_CONFIGS: Record<GameModeId, ModeConfig> = {
  classic: {
    id: 'classic',
    label: 'Classic',
    description: 'Type a curated paragraph as fast and accurately as possible.',
    endCondition: 'complete',
    scoringRule: 'Standard 5-character WPM, ranked by finish time.',
    generateText: () => getRandomParagraph(),
  },
  words: {
    id: 'words',
    label: 'Words',
    description: 'Sprint through 25 or 50 common English words.',
    endCondition: 'complete',
    scoringRule: 'Standard 5-character WPM across the chosen word count.',
    defaultLength: 25,
    lengthOptions: [25, 50],
    generateText: (options) => generateWords(options?.length ?? 25),
  },
  time: {
    id: 'time',
    label: 'Time',
    description: 'Type as many words as you can in 30 or 60 seconds.',
    endCondition: 'timer',
    scoringRule: 'Ranked by correct characters typed, then accuracy.',
    defaultLength: 30,
    lengthOptions: [30, 60],
    generateText: () => generateWords(120),
  },
  hard: {
    id: 'hard',
    label: 'Hard',
    description: 'Capitals, numbers, symbols, and tricky punctuation.',
    endCondition: 'complete',
    scoringRule: 'Standard 5-character WPM with strict symbol accuracy.',
    generateText: () => getRandomHardParagraph(),
  },
  amharic: {
    id: 'amharic',
    label: 'Amharic',
    description: 'Type Amharic (Ethiopic) paragraphs with your Amharic keyboard.',
    endCondition: 'complete',
    scoringRule:
      'Space-separated Words Per Minute (Ethiopic syllables carry more information per character than Latin letters).',
    generateText: () => getRandomAmharicParagraph(),
  },
};

/**
 * Extracts the base mode ('classic' | 'words' | 'time' | 'hard' | 'amharic')
 * from stored Score/Room mode keys like 'words-25' or 'time-60'.
 */
export function getBaseMode(mode?: string | null): GameModeId {
  if (!mode) return 'classic';
  if (mode.startsWith('words')) return 'words';
  if (mode.startsWith('time')) return 'time';
  if (mode === 'hard') return 'hard';
  if (mode === 'amharic') return 'amharic';
  return 'classic';
}

/**
 * Formats a canonical Score.mode key so leaderboards never mix lengths/modes
 * (e.g. 'words-25', 'words-50', 'time-30', 'time-60', 'classic', 'hard', 'amharic').
 */
export function formatModeKey(mode: GameModeId, length?: number | null): string {
  if (mode === 'words') {
    return `words-${length === 50 ? 50 : 25}`;
  }
  if (mode === 'time') {
    return `time-${length === 60 ? 60 : 30}`;
  }
  return mode;
}

export function formatModeLabel(modeKey?: string | null): string {
  switch (modeKey) {
    case 'words-25':
      return 'Words 25';
    case 'words-50':
      return 'Words 50';
    case 'time-30':
      return 'Time 30s';
    case 'time-60':
      return 'Time 60s';
    case 'hard':
      return 'Hard';
    case 'amharic':
      return 'Amharic';
    case 'quotes':
      return 'Quotes';
    case 'code':
      return 'Code';
    case 'custom':
      return 'Custom';
    default:
      return 'Classic';
  }
}

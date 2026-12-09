/**
 * 200 common English words for Words and Time typing modes.
 */
export const COMMON_WORDS: string[] = [
  'the', 'be', 'to', 'of', 'and', 'a', 'in', 'that', 'have', 'i',
  'it', 'for', 'not', 'on', 'with', 'he', 'as', 'you', 'do', 'at',
  'this', 'but', 'his', 'by', 'from', 'they', 'we', 'say', 'her', 'she',
  'or', 'an', 'will', 'my', 'one', 'all', 'would', 'there', 'their', 'what',
  'so', 'up', 'out', 'if', 'about', 'who', 'get', 'which', 'go', 'me',
  'when', 'make', 'can', 'like', 'time', 'no', 'just', 'him', 'know', 'take',
  'people', 'into', 'year', 'your', 'good', 'some', 'could', 'them', 'see', 'other',
  'than', 'then', 'now', 'look', 'only', 'come', 'its', 'over', 'think', 'also',
  'back', 'after', 'use', 'two', 'how', 'our', 'work', 'first', 'well', 'way',
  'even', 'new', 'want', 'because', 'any', 'these', 'give', 'day', 'most', 'us',
  'great', 'between', 'need', 'large', 'often', 'hand', 'high', 'place', 'hold', 'turn',
  'help', 'line', 'mean', 'before', 'move', 'right', 'boy', 'old', 'too', 'same',
  'tell', 'does', 'set', 'three', 'air', 'play', 'small', 'end', 'put', 'home',
  'read', 'port', 'spell', 'add', 'land', 'here', 'must', 'big', 'act', 'why',
  'ask', 'men', 'change', 'went', 'light', 'kind', 'off', 'house', 'try', 'again',
  'point', 'world', 'near', 'build', 'self', 'earth', 'head', 'stand', 'own', 'page',
  'should', 'found', 'answer', 'school', 'grow', 'study', 'still', 'learn', 'plant', 'cover',
  'food', 'sun', 'four', 'keep', 'eye', 'never', 'last', 'let', 'city', 'tree',
  'cross', 'farm', 'hard', 'start', 'might', 'story', 'far', 'sea', 'draw', 'left',
  'late', 'run', 'while', 'press', 'close', 'night', 'real', 'life', 'few', 'north',
];

/**
 * Picks `count` random words from COMMON_WORDS without repeating the same word twice in a row.
 */
export function generateWords(count: number): string {
  if (count <= 0) return '';
  const result: string[] = [];
  let prev = '';

  for (let i = 0; i < count; i++) {
    let candidate = COMMON_WORDS[Math.floor(Math.random() * COMMON_WORDS.length)];
    while (candidate === prev && COMMON_WORDS.length > 1) {
      candidate = COMMON_WORDS[Math.floor(Math.random() * COMMON_WORDS.length)];
    }
    result.push(candidate);
    prev = candidate;
  }

  return result.join(' ');
}

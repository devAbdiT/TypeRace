export type Difficulty = 'easy' | 'medium' | 'hard';

export const PARAGRAPHS_BY_DIFFICULTY: Record<Difficulty, string[]> = {
  easy: [
    "The quick brown fox jumps over the lazy dog. Practice every day to build steady rhythm and confidence on the keyboard.",
    "Clean code is easy to read and simple to maintain. Take a deep breath, keep your eyes ahead, and type each word smoothly.",
  ],
  medium: [
    "Speed and precision define a true typist. Practice everyday to enhance your rhythm, muscle memory, and focus on the keyboard.",
    "Building real-time web applications with Next.js, Prisma, and Pusher enables instant user interaction across global networks.",
    "Software engineering is the application of engineering principles to software development. Great developers type with clarity and intent.",
  ],
  hard: [
    "Artificial intelligence is transforming how developers design, test, and ship modern full-stack web applications with confidence.",
    "PostgreSQL transactions guarantee atomicity, consistency, isolation, and durability—ensuring multi-step mutations either succeed together or roll back cleanly.",
  ],
};

export const SAMPLE_PARAGRAPHS = [
  ...PARAGRAPHS_BY_DIFFICULTY.easy,
  ...PARAGRAPHS_BY_DIFFICULTY.medium,
  ...PARAGRAPHS_BY_DIFFICULTY.hard,
];

export function getRandomParagraph(difficulty?: string): string {
  const normalized = difficulty?.toLowerCase() as Difficulty | undefined;
  const pool =
    normalized && normalized in PARAGRAPHS_BY_DIFFICULTY
      ? PARAGRAPHS_BY_DIFFICULTY[normalized]
      : SAMPLE_PARAGRAPHS;

  const index = Math.floor(Math.random() * pool.length);
  return pool[index];
}

export type Difficulty = 'easy' | 'medium' | 'hard';

export interface ParagraphEntry {
  text: string;
  difficulty: Difficulty;
}

export const paragraphs: ParagraphEntry[] = [
  // 7 Easy paragraphs (under 200 chars, simple words)
  {
    difficulty: 'easy',
    text: 'The quick brown fox jumps over the lazy dog. Practice every day to build steady rhythm and confidence on the keyboard.',
  },
  {
    difficulty: 'easy',
    text: 'Clean code is easy to read and simple to maintain. Take a deep breath, keep your eyes ahead, and type each word smoothly.',
  },
  {
    difficulty: 'easy',
    text: 'Morning sunlight fills the quiet room while fresh coffee cools beside the desk. A calm mind helps your fingers move faster.',
  },
  {
    difficulty: 'easy',
    text: 'Small steps every single day lead to real skill over time. Focus on hitting the right keys before chasing a higher speed.',
  },
  {
    difficulty: 'easy',
    text: 'Rain taps softly on the window glass as the train rolls down the track. Books, maps, and warm tea make the long trip fly by.',
  },
  {
    difficulty: 'easy',
    text: 'Good habits start with steady practice and clear goals. Keep your wrists relaxed and let each letter flow onto the screen.',
  },
  {
    difficulty: 'easy',
    text: 'The green park is full of tall trees and bright flowers today. People walk their dogs along the wide path near the small lake.',
  },

  // 7 Medium paragraphs (200-300 chars, moderate vocabulary)
  {
    difficulty: 'medium',
    text: 'Building real-time web applications with Next.js, Prisma, and Pusher enables instant user interaction across global networks. Every keystroke travels from your browser to the server and back to every player in milliseconds.',
  },
  {
    difficulty: 'medium',
    text: 'Software engineering is the application of structured principles to modern software development. Great developers type with clarity and intent, balancing rapid iteration with thoughtful design decisions that keep systems reliable.',
  },
  {
    difficulty: 'medium',
    text: 'Speed and precision define a true typist during any competitive match. Training your muscle memory reduces hesitation on common letter combinations, allowing you to maintain a consistent pace even when the pressure rises.',
  },
  {
    difficulty: 'medium',
    text: 'Relational databases organize information into structured tables connected by foreign keys and constraints. When multiple users update shared records at the same moment, carefully designed queries keep all stored data accurate.',
  },
  {
    difficulty: 'medium',
    text: 'Modern web browsers execute complex layouts, animations, and network requests in parallel. Understanding how state updates trigger rendering helps engineers eliminate unnecessary lag and deliver responsive user interfaces.',
  },
  {
    difficulty: 'medium',
    text: 'Learning a mechanical keyboard layout takes patience during the first few weeks, yet the long-term payoff is remarkable. Accurate touch typing frees your attention from the keys so you can focus entirely on solving problems.',
  },
  {
    difficulty: 'medium',
    text: 'Observing live telemetry during a multiplayer race turns ordinary practice into an exciting challenge. Watching opponents surge ahead motivates players to stay composed, avoid careless mistakes, and finish every sentence cleanly.',
  },

  // 6 Hard paragraphs (300+ chars, complex words and punctuation)
  {
    difficulty: 'hard',
    text: 'PostgreSQL transactions guarantee atomicity, consistency, isolation, and durability; this ensures multi-step mutations either succeed together or roll back cleanly! Without strict transactional boundaries, concurrent writes can easily leave distributed databases in partially updated, hard-to-debug states.',
  },
  {
    difficulty: 'hard',
    text: 'Asynchronous architectures rely on non-blocking I/O, event loops, and resilient message queues to handle thousands of simultaneous network connections. However, debugging subtle race conditions across microservices demands meticulous logging, deterministic retries, and well-defined idempotency keys.',
  },
  {
    difficulty: 'hard',
    text: 'Cryptographic protocols protect sensitive credentials in transit using asymmetric key exchange, authenticated encryption, and certificate validation. Even a subtle misconfiguration (such as skipping TLS verification or leaking environment secrets) can compromise an otherwise well-engineered application.',
  },
  {
    difficulty: 'hard',
    text: 'Performance optimization rarely begins with premature micro-tweaks; instead, experienced engineers profile bottlenecks, measure tail latency (p95 and p99), and inspect database query plans! Indexing frequently filtered columns often yields a tenfold improvement without complicating application code.',
  },
  {
    difficulty: 'hard',
    text: 'TypeScript enforces structural type safety at compile time, catching subtle mismatches between API payloads, database schemas, and UI components long before deployment. Combined with runtime input validation, strict compiler flags dramatically reduce unexpected exceptions in production environments.',
  },
  {
    difficulty: 'hard',
    text: 'Designing real-time collaborative software requires reconciling optimistic client updates with authoritative server state. When latency spikes or packets arrive out of order, conflict-resolution strategies (like sequence numbers, server timestamps, and periodic synchronization) keep every player aligned.',
  },
];

export const PARAGRAPHS_BY_DIFFICULTY: Record<Difficulty, string[]> = {
  easy: paragraphs.filter((p) => p.difficulty === 'easy').map((p) => p.text),
  medium: paragraphs.filter((p) => p.difficulty === 'medium').map((p) => p.text),
  hard: paragraphs.filter((p) => p.difficulty === 'hard').map((p) => p.text),
};

export const SAMPLE_PARAGRAPHS = paragraphs.map((p) => p.text);

export function getRandomParagraphEntry(difficulty?: string): ParagraphEntry {
  const normalized = difficulty?.toLowerCase();
  const filtered =
    normalized && (normalized === 'easy' || normalized === 'medium' || normalized === 'hard')
      ? paragraphs.filter((p) => p.difficulty === normalized)
      : paragraphs;

  return filtered[Math.floor(Math.random() * filtered.length)];
}

export function getRandomParagraph(difficulty?: string): string {
  return getRandomParagraphEntry(difficulty).text;
}

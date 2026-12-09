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

// 10 Hard paragraphs with capitals, punctuation, and numbers (kept separate from `paragraphs`
// so daily challenge date-hash indices remain 100% stable).
export const HARD_PARAGRAPHS: string[] = [
  'Server #42 processed 9,840 requests/sec at 99.98% uptime! When latency spiked above 120ms, the auto-scaler launched 4 new nodes across us-east-1.',
  'In 2026, TypeScript 5.9 & Next.js 16 reduced bundle sizes by 38.5%. Did you verify whether `strictNullChecks: true` caught all edge cases?',
  'Check invoice #INV-7392 ($1,249.50 USD) before 5:00 PM EST; otherwise, late fees of 2.5% apply automatically on the 1st of next month!',
  'HTTP/3 relies on QUIC (RFC 9000) over UDP port 443, eliminating head-of-line blocking. Ping times dropped from 84ms to 31ms in benchmark #7.',
  '"Measure twice, cut once," said Dr. Elena Vance during Q3 Review #14. Roughly 72.4% of regressions stemmed from unvalidated JSON payloads!',
  'PostgreSQL 17 handles 15,000+ TPS when B-tree indexes fit in 16GB RAM. Never run `DELETE FROM users;` without a `WHERE id = $1` clause!',
  'Flight ET-508 departs Addis Ababa (ADD) at 22:45 EAT and arrives at 06:15 UTC+1; Gate B-12 closes strictly 25 minutes prior.',
  'AES-256-GCM encryption uses a 96-bit nonce + 128-bit authentication tag. Rotating keys every 90 days (e.g., 2026-03-01) keeps secrets safe!',
  'At 300 DPI, a 4K display renders 3840x2160 pixels (8,294,400 total). Can your GPU sustain 144 FPS with ray-tracing set to High?',
  'Audit Log [2026-11-30T14:22:09Z]: User "alex_99" updated 3 records, exported CSV (4.2 MB), and logged out cleanly — status: 200 OK.',
];

// 10 Amharic paragraphs for Amharic IME typing mode (normalized to NFC).
export const AMHARIC_PARAGRAPHS: string[] = [
  'ኢትዮጵያ በምስራቅ አፍሪካ የምትገኝ ታሪካዊ ሀገር ናት። ህዝቧም በእንግዳ ተቀባይነቱ እና በባህሉ ይታወቃል።',
  'አዲስ አበባ የኢትዮጵያ ዋና ከተማ ስትሆን የአፍሪካ ህብረት መቀመጫም ናት። ከተማዋ በየቀኑ እያደገች ትገኛለች።',
  'ቡና የኢትዮጵያ ዋነኛ የወጪ ንግድ ምርት ነው። የቡና ሥነ ሥርዓት በባህላችን ውስጥ ትልቅ ቦታ አለው።',
  'ትምህርት የእድገት እና የለውጥ ቁልፍ ነው። ወጣቶች በየዕለቱ አዳዲስ ክህሎቶችን መማር አለባቸው።',
  'ጤናማ አመጋገብ እና የአካል ብቃት እንቅስቃሴ ለረጅም ዕድሜ እና ለደስታ ህይወት መሠረት ናቸው።',
  'ቴክኖሎጂ በዘመናዊው ዓለም የሰዎችን ህይወት እያቀለለ ይገኛል። ፈጣን የጽሑፍ ክህሎትም ለስራ በጣም ጠቃሚ ነው።',
  'የዝናብ ወቅት ሲመጣ ተራራዎች እና ሜዳዎች በአረንጓዴ ተክሎች ይሸፈናሉ። ተፈጥሮም በአዲስ ውበት ትደምቃለች።',
  'መጽሐፍ ማንበብ እውቀትን ያሰፋል አእምሮንም ያበለጽጋል። በቀን ጥቂት ደቂቃዎችን ለንባብ መመደብ ጥሩ ልምድ ነው።',
  'ትዕግስት እና ጠንካራ ስራ ለስኬት ያበቃሉ። ትልቅ ግብ ያለው ሰው በየቀኑ ትንሽ እርምጃ ወደፊት ይራመዳል።',
  'ሰላም እና መከባበር ለማህበረሰብ እድገት ወሳኝ ናቸው። በጋራ በመስራት የተሻለ ነገን መገንባት እንችላለን።',
].map((p) => p.normalize('NFC'));

export function getRandomHardParagraph(): string {
  return HARD_PARAGRAPHS[Math.floor(Math.random() * HARD_PARAGRAPHS.length)];
}

export function getRandomAmharicParagraph(): string {
  return AMHARIC_PARAGRAPHS[Math.floor(Math.random() * AMHARIC_PARAGRAPHS.length)];
}

export const SAMPLE_PARAGRAPHS = [
  "Speed and precision define a true typist. Practice everyday to enhance your rhythm, muscle memory, and focus on the keyboard.",
  "The quick brown fox jumps over the lazy dog. Programming requires high attention to detail and consistent typing mechanics.",
  "Software engineering is the application of engineering principles to software development. Great developers type with clarity and intent.",
  "Building real-time web applications with Next.js, Prisma, and Pusher enables instant user interaction across global networks.",
  "Artificial intelligence is transforming how developers design, test, and ship modern full-stack web applications with confidence."
];

export function getRandomParagraph(): string {
  const index = Math.floor(Math.random() * SAMPLE_PARAGRAPHS.length);
  return SAMPLE_PARAGRAPHS[index];
}

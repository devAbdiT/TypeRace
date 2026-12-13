import 'dotenv/config';
import { PrismaClient } from '../generated/prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  throw new Error('DATABASE_URL is required to run prisma/seed.ts');
}

const adapter = new PrismaPg({ connectionString });
const prisma = new PrismaClient({ adapter });

const DEMO_PLAYERS = [
  { username: 'demo_dawit', rating: 1740, wpm: 128, accuracy: 99.1, streak: 14 },
  { username: 'demo_sara', rating: 1655, wpm: 119, accuracy: 98.7, streak: 11 },
  { username: 'demo_abdi', rating: 1580, wpm: 112, accuracy: 98.2, streak: 9 },
  { username: 'demo_lena', rating: 1495, wpm: 105, accuracy: 97.9, streak: 7 },
  { username: 'demo_kaleb', rating: 1430, wpm: 99, accuracy: 97.4, streak: 6 },
  { username: 'demo_maya', rating: 1385, wpm: 94, accuracy: 97.0, streak: 5 },
  { username: 'demo_tarik', rating: 1320, wpm: 89, accuracy: 96.5, streak: 4 },
  { username: 'demo_hana', rating: 1270, wpm: 85, accuracy: 96.8, streak: 8 },
  { username: 'demo_yonas', rating: 1215, wpm: 81, accuracy: 95.9, streak: 3 },
  { username: 'demo_chloe', rating: 1180, wpm: 78, accuracy: 96.2, streak: 2 },
  { username: 'demo_sam', rating: 1140, wpm: 74, accuracy: 95.4, streak: 4 },
  { username: 'demo_nina', rating: 1105, wpm: 71, accuracy: 95.8, streak: 1 },
  { username: 'demo_omar', rating: 1070, wpm: 68, accuracy: 94.9, streak: 3 },
  { username: 'demo_elena', rating: 1035, wpm: 64, accuracy: 95.1, streak: 2 },
  { username: 'demo_noah', rating: 1005, wpm: 61, accuracy: 94.5, streak: 1 },
  { username: 'demo_mekdes', rating: 975, wpm: 58, accuracy: 94.2, streak: 5 },
  { username: 'demo_liam', rating: 940, wpm: 54, accuracy: 93.8, streak: 1 },
  { username: 'demo_selam', rating: 910, wpm: 50, accuracy: 93.4, streak: 2 },
  { username: 'demo_lucas', rating: 870, wpm: 46, accuracy: 92.6, streak: 1 },
  { username: 'demo_eden', rating: 830, wpm: 42, accuracy: 92.1, streak: 1 },
];

const MODES = ['classic', 'words-25', 'words-50', 'time-30', 'time-60', 'hard'] as const;

async function main() {
  const todayUtc = new Date().toISOString().slice(0, 10);

  for (let i = 0; i < DEMO_PLAYERS.length; i++) {
    const p = DEMO_PLAYERS[i];

    // Clearly mark seeded accounts as demo accounts
    const user = await prisma.user.upsert({
      where: { username: p.username },
      update: {
        name: `${p.username} (Demo Account)`,
        rating: p.rating,
        peakRating: p.rating + 25,
        rankedRaces: 12 + (i % 20),
        currentStreak: p.streak,
        longestStreak: p.streak + 3,
        lastDailyDate: todayUtc,
      },
      create: {
        username: p.username,
        name: `${p.username} (Demo Account)`,
        email: `${p.username}@demo.typerace.local`,
        rating: p.rating,
        peakRating: p.rating + 25,
        rankedRaces: 12 + (i % 20),
        currentStreak: p.streak,
        longestStreak: p.streak + 3,
        lastDailyDate: todayUtc,
      },
    });

    // Seed today's daily leaderboard entry (idempotent via unique [userId, date])
    const dailyTime = Number((220 / Math.max(1, p.wpm * 5 / 60)).toFixed(2));
    await prisma.dailyScore.upsert({
      where: {
        userId_date: {
          userId: user.id,
          date: todayUtc,
        },
      },
      update: {
        wpm: p.wpm,
        accuracy: p.accuracy,
        timeTaken: dailyTime,
      },
      create: {
        userId: user.id,
        date: todayUtc,
        wpm: p.wpm,
        accuracy: p.accuracy,
        timeTaken: dailyTime,
      },
    });

    // Seed global scores only if this demo user has none yet
    const existingScores = await prisma.score.count({ where: { userId: user.id } });
    if (existingScores === 0) {
      const scoresToCreate = [0, 1, 2].map((offset) => {
        const mode = MODES[(i + offset) % MODES.length];
        const wpm = Math.max(35, p.wpm - offset * 4);
        const paragraphLength = 210 + offset * 30;
        const timeTaken = Number((paragraphLength / 5 / (wpm / 60)).toFixed(2));
        return {
          username: p.username,
          userId: user.id,
          wpm,
          accuracy: p.accuracy,
          errors: Math.max(0, Math.round(((100 - p.accuracy) / 100) * paragraphLength)),
          paragraphLength,
          timeTaken,
          mode,
          isCustom: false,
          rank: (offset % 3) + 1,
          playersCount: 4,
          flagged: false,
          createdAt: new Date(Date.now() - offset * 86_400_000),
        };
      });
      await prisma.score.createMany({ data: scoresToCreate });
    }
  }

  console.log(`Seeded ${DEMO_PLAYERS.length} demo accounts, scores, and daily leaderboard (${todayUtc}).`);
}

main()
  .catch((err) => {
    console.error('Seed failed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

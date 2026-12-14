import { PrismaClient } from '@/generated/prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

// Provide a harmless fallback connection string during build-time module evaluation
// (Next.js "Collecting page data") so PrismaClient constructor never throws if
// DATABASE_URL is absent during build. Runtime queries still require DATABASE_URL.
const connectionString =
  process.env.DATABASE_URL || 'postgresql://build:build@localhost:5432/build';

const adapter = new PrismaPg({ connectionString });

export const db =
  globalForPrisma.prisma ??
  new PrismaClient({ adapter });

export const prisma = db;
export default db;

if (process.env.NODE_ENV !== 'production') globalForPrisma.prisma = db;

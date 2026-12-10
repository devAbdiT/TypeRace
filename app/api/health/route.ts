import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { log } from '@/lib/logger';

const REQUIRED_PUSHER_ENVS = [
  'PUSHER_APP_ID',
  'PUSHER_KEY',
  'PUSHER_SECRET',
  'PUSHER_CLUSTER',
  'NEXT_PUBLIC_PUSHER_KEY',
  'NEXT_PUBLIC_PUSHER_CLUSTER',
] as const;

export async function GET() {
  const time = new Date().toISOString();
  const missingPusherEnvs = REQUIRED_PUSHER_ENVS.filter((key) => !process.env[key]);
  const pusherStatus = missingPusherEnvs.length === 0 ? 'ok' : 'missing';

  try {
    await prisma.$queryRaw`SELECT 1`;
    const status = pusherStatus === 'ok' ? 'ok' : 'degraded';

    if (pusherStatus !== 'ok') {
      log.warn('health', 'Health check degraded: missing Pusher env vars', {
        missingPusherEnvs,
      });
    }

    return NextResponse.json(
      {
        status,
        db: 'ok',
        pusher: pusherStatus,
        time,
      },
      { status: 200 }
    );
  } catch (error) {
    log.error('health', 'Database health check failed', {
      error: error instanceof Error ? error.message : 'Unknown error',
    });

    return NextResponse.json(
      {
        status: 'error',
        db: 'error',
        pusher: pusherStatus,
        time,
      },
      { status: 503 }
    );
  }
}

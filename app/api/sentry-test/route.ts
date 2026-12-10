import { NextResponse } from 'next/server';
import * as Sentry from '@sentry/nextjs';
import { log } from '@/lib/logger';

/**
 * Temporary verification route for Sentry.
 * Visit GET /api/sentry-test to verify errors appear in Sentry with route/room tags.
 * Remove this file once you have confirmed your Sentry setup works.
 */
export async function GET() {
  const testError = new Error('TypeRace Sentry verification error');

  Sentry.captureException(testError, {
    tags: {
      route: 'sentry-test',
      room: 'TEST-0000',
    },
    extra: {
      purpose: 'Verify Sentry DSN and source maps in production',
    },
  });

  log.error('sentry-test', 'Triggered deliberate Sentry verification error', {
    roomId: 'TEST-0000',
  });

  return NextResponse.json(
    {
      ok: false,
      message: 'Deliberate test error sent to Sentry with route=sentry-test and room=TEST-0000.',
    },
    { status: 500 }
  );
}

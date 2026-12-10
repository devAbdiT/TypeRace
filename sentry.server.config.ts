import * as Sentry from '@sentry/nextjs';

Sentry.init({
  dsn: process.env.SENTRY_DSN || process.env.NEXT_PUBLIC_SENTRY_DSN,

  // Sample 10% of server transactions to stay within the free tier quota
  tracesSampleRate: 0.1,

  ignoreErrors: ['NEXT_NOT_FOUND', 'NEXT_REDIRECT', 'AbortError'],

  beforeSend(event, hint) {
    const error = hint.originalException as { status?: number } | undefined;
    // Ignore expected validation (400) and rate-limit (429) responses
    if (error?.status === 400 || error?.status === 429) {
      return null;
    }
    return event;
  },
});

import * as Sentry from '@sentry/nextjs';

Sentry.init({
  dsn: process.env.SENTRY_DSN || process.env.NEXT_PUBLIC_SENTRY_DSN,

  // Sample 10% of edge transactions to stay within the free tier quota
  tracesSampleRate: 0.1,
});

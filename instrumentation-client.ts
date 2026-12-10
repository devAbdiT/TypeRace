import * as Sentry from '@sentry/nextjs';

Sentry.init({
  dsn: process.env.NEXT_PUBLIC_SENTRY_DSN || process.env.SENTRY_DSN,

  // Keep trace sampling at 10% to stay comfortably within the Sentry free tier quota
  tracesSampleRate: 0.1,

  // Ignore expected client/network noise and user-cancelled navigation
  ignoreErrors: [
    'AbortError',
    'The user aborted a request',
    'ResizeObserver loop limit exceeded',
    'ResizeObserver loop completed with undelivered notifications',
    'NEXT_NOT_FOUND',
    'NEXT_REDIRECT',
  ],

  beforeSend(event, hint) {
    const error = hint.originalException as { status?: number; name?: string } | undefined;
    if (error?.status === 400 || error?.status === 429) {
      return null;
    }
    if (error?.name === 'AbortError') {
      return null;
    }
    return event;
  },
});

export const onRouterTransitionStart = Sentry.captureRouterTransitionStart;

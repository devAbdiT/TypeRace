'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import * as Sentry from '@sentry/nextjs';

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    Sentry.captureException(error);
  }, [error]);

  return (
    <div className="min-h-[70vh] flex items-center justify-center px-4">
      <div className="max-w-md w-full rounded-2xl border border-[#2A2A2A] bg-[#1A1A1A] p-8 text-center space-y-5 shadow-xl">
        <div className="text-4xl">⚠️</div>
        <h1 className="text-2xl font-bold text-slate-100">Something went wrong</h1>
        <p className="text-sm text-slate-400">
          An unexpected error occurred. Our team has been notified automatically.
        </p>
        <div className="flex flex-col sm:flex-row gap-3 justify-center pt-2">
          <button
            type="button"
            onClick={() => reset()}
            className="px-5 py-2.5 rounded-lg bg-[#3B82F6] hover:bg-blue-600 text-white text-sm font-semibold transition-colors cursor-pointer"
          >
            Try again
          </button>
          <Link
            href="/"
            className="px-5 py-2.5 rounded-lg border border-[#2A2A2A] bg-[#0F0F0F] hover:bg-neutral-800 text-slate-200 text-sm font-semibold transition-colors"
          >
            Back to home
          </Link>
        </div>
      </div>
    </div>
  );
}

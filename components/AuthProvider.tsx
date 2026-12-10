'use client';

import { useEffect } from 'react';
import { SessionProvider, useSession } from 'next-auth/react';
import * as Sentry from '@sentry/nextjs';

function SentryUserSync() {
  const { data: session } = useSession();

  useEffect(() => {
    if (session?.user?.id) {
      // Only send anonymous user ID to Sentry — never email, username, or phone
      Sentry.setUser({ id: session.user.id });
    } else {
      Sentry.setUser(null);
    }
  }, [session?.user?.id]);

  return null;
}

export default function AuthProvider({ children }: { children: React.ReactNode }) {
  return (
    <SessionProvider>
      <SentryUserSync />
      {children}
    </SessionProvider>
  );
}

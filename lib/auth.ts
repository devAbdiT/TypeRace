import { NextAuthOptions, getServerSession } from 'next-auth';
import GitHubProvider from 'next-auth/providers/github';
import GoogleProvider from 'next-auth/providers/google';
import { PrismaAdapter } from '@auth/prisma-adapter';
import { db } from '@/lib/db';
import { redirect } from 'next/navigation';

export const authOptions: NextAuthOptions = {
  // Cast db because Prisma 7 generates client into ./generated/prisma
  adapter: PrismaAdapter(db as unknown as Parameters<typeof PrismaAdapter>[0]),
  providers: [
    GitHubProvider({
      clientId: process.env.GITHUB_ID || '',
      clientSecret: process.env.GITHUB_SECRET || '',
    }),
    GoogleProvider({
      clientId: process.env.GOOGLE_CLIENT_ID || '',
      clientSecret: process.env.GOOGLE_CLIENT_SECRET || '',
    }),
  ],
  session: {
    strategy: 'database',
  },
  pages: {
    signIn: '/signin',
    error: '/signin',
  },
  callbacks: {
    async session({ session, user }) {
      if (session.user && user) {
        session.user.id = user.id;
        session.user.username = (user as { username?: string | null }).username ?? null;
      }
      return session;
    },
  },
};

/**
 * Server-side helper to fetch the current NextAuth session.
 */
export async function getAuthSession() {
  return getServerSession(authOptions);
}

/**
 * Server-side guard for protected pages (onboarding, settings).
 * Redirects to /signin if unauthenticated.
 */
export async function requireAuth() {
  const session = await getAuthSession();
  if (!session?.user?.id) {
    redirect('/signin');
  }
  return session;
}

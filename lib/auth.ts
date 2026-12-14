import { NextAuthOptions, getServerSession } from 'next-auth';
import GitHubProvider from 'next-auth/providers/github';
import GoogleProvider from 'next-auth/providers/google';
import { PrismaAdapter } from '@auth/prisma-adapter';
import { db } from '@/lib/db';
import { redirect } from 'next/navigation';

function isAdminEmail(email?: string | null): boolean {
  if (!email) return false;
  const raw = process.env.ADMIN_EMAILS || '';
  const admins = raw
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  return admins.includes(email.trim().toLowerCase());
}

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
    async signIn({ user }) {
      // Promote matching ADMIN_EMAILS users on login — never from client input
      if (user?.id && isAdminEmail(user.email)) {
        try {
          await db.user.update({
            where: { id: user.id },
            data: { role: 'admin' },
          });
        } catch {
          // Ignore if user row is not yet created on first OAuth signup; handled in session below
        }
      }
      return true;
    },
    async session({ session, user }) {
      if (session.user && user) {
        session.user.id = user.id;
        session.user.username = (user as { username?: string | null }).username ?? null;

        let role = (user as { role?: string }).role ?? 'user';
        if (role !== 'admin' && isAdminEmail(user.email)) {
          role = 'admin';
          await db.user
            .update({ where: { id: user.id }, data: { role: 'admin' } })
            .catch(() => {});
        }
        session.user.role = role;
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

/**
 * Server-side guard for admin pages (/admin/reports).
 */
export async function requireAdmin() {
  const session = await requireAuth();
  if (session.user.role !== 'admin') {
    redirect('/');
  }
  return session;
}

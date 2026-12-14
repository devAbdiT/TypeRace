import { NextRequest, NextResponse } from 'next/server';
import { getAuthSession } from '@/lib/auth';
import { db } from '@/lib/db';
import { getTier } from '@/lib/tiers';
import { checkLimit } from '@/lib/rateLimit';
import { rateLimitResponse } from '@/lib/apiHelpers';

// GET /api/users/search?q=... - Returns only public handle + tier (never emails or private data)
export async function GET(req: NextRequest) {
  const session = await getAuthSession();
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
  }

  const limitResult = await checkLimit('userSearch', session.user.id);
  if (!limitResult.ok) {
    return rateLimitResponse(limitResult.retryAfterSec);
  }

  const q = (req.nextUrl.searchParams.get('q') || '').trim();
  if (q.length < 2) {
    return NextResponse.json({ users: [] });
  }

  try {
    const users = await db.user.findMany({
      where: {
        id: { not: session.user.id },
        username: {
          not: null,
          contains: q,
          mode: 'insensitive',
        },
      },
      select: {
        username: true,
        rating: true,
      },
      take: 8,
      orderBy: { rating: 'desc' },
    });

    return NextResponse.json({
      users: users
        .filter((u): u is { username: string; rating: number } => Boolean(u.username))
        .map((u) => {
          const tier = getTier(u.rating);
          return {
            username: u.username,
            tier: { name: tier.name, color: tier.color, icon: tier.icon },
          };
        }),
    });
  } catch (error) {
    console.error('GET /api/users/search error:', error);
    return NextResponse.json({ error: 'Search failed' }, { status: 500 });
  }
}

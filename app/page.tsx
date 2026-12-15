import { Suspense } from 'react';
import { redirect } from 'next/navigation';
import { db } from '@/lib/db';
import { getAuthSession } from '@/lib/auth';
import { getTodayKey } from '@/lib/daily';
import Navbar from '@/components/layout/Navbar';
import Hero, { type HeroStatsSummary, type HeroUserSummary } from '@/components/home/Hero';
import FadeInSection from '@/components/home/FadeInSection';
import SectionSkeleton from '@/components/home/SectionSkeleton';
import LiveNowSection from '@/components/home/LiveNowSection';
import DailyChallengeSection from '@/components/home/DailyChallengeSection';
import GameModesSection from '@/components/home/GameModesSection';
import HowItWorksSection from '@/components/home/HowItWorksSection';
import LeaderboardPreviewSection from '@/components/home/LeaderboardPreviewSection';
import FeaturesGridSection from '@/components/home/FeaturesGridSection';
import Footer from '@/components/home/Footer';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const session = await getAuthSession();

  if (session?.user?.id && !session.user.username) {
    redirect('/onboarding');
  }

  let heroUser: HeroUserSummary | null = null;
  let stats: HeroStatsSummary = { totalRaces: 0, playersOnline: 0, bestWpmToday: 0 };

  try {
    const startOfTodayUtc = new Date(`${getTodayKey()}T00:00:00.000Z`);
    const twoMinutesAgo = new Date(Date.now() - 2 * 60 * 1000);

    const [totalRaces, onlineUsers, activeRoomPlayers, bestTodayAgg, userRow] =
      await Promise.all([
        db.score.count({ where: { flagged: false } }),
        db.user.count({ where: { lastSeenAt: { gte: twoMinutesAgo } } }),
        db.player.count({
          where: {
            connected: true,
            room: { status: { in: ['WAITING', 'COUNTDOWN', 'IN_PROGRESS'] } },
          },
        }),
        db.score.aggregate({
          where: { flagged: false, createdAt: { gte: startOfTodayUtc } },
          _max: { wpm: true },
        }),
        session?.user?.id
          ? db.user.findUnique({
              where: { id: session.user.id },
              select: {
                id: true,
                username: true,
                image: true,
                rating: true,
                currentStreak: true,
              },
            })
          : Promise.resolve(null),
      ]);

    stats = {
      totalRaces,
      playersOnline: Math.max(onlineUsers, activeRoomPlayers),
      bestWpmToday: bestTodayAgg._max.wpm ?? 0,
    };

    if (userRow?.username) {
      heroUser = {
        id: userRow.id,
        username: userRow.username,
        image: userRow.image,
        rating: userRow.rating,
        streak: userRow.currentStreak,
      };
    }
  } catch {
    // Render gracefully with zeroed stats if DB is temporarily unreachable
  }

  return (
    <div className="min-h-screen flex flex-col relative">
      {/* Fixed subtle dot-grid and radial hero glow */}
      <div className="fixed inset-0 bg-dot-grid pointer-events-none z-0" aria-hidden="true" />
      <div
        className="fixed inset-x-0 top-0 h-[560px] hero-radial-glow pointer-events-none z-0"
        aria-hidden="true"
      />

      <Navbar />

      <main className="relative z-10 flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <FadeInSection>
          <Hero user={heroUser} stats={stats} />
        </FadeInSection>

        <FadeInSection delay={0.08}>
          <Suspense fallback={<SectionSkeleton rows={3} />}>
            <LiveNowSection />
          </Suspense>
        </FadeInSection>

        <FadeInSection delay={0.14}>
          <Suspense fallback={<SectionSkeleton rows={2} />}>
            <DailyChallengeSection userStreak={heroUser?.streak ?? 0} />
          </Suspense>
        </FadeInSection>

        <FadeInSection delay={0.2}>
          <GameModesSection />
        </FadeInSection>

        <FadeInSection delay={0.26}>
          <HowItWorksSection />
        </FadeInSection>

        <FadeInSection delay={0.32}>
          <Suspense fallback={<SectionSkeleton rows={1} />}>
            <LeaderboardPreviewSection />
          </Suspense>
        </FadeInSection>

        <FadeInSection delay={0.38}>
          <FeaturesGridSection />
        </FadeInSection>

        <Footer />
      </main>
    </div>
  );
}

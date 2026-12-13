import type { Metadata } from 'next';
import Link from 'next/link';
import { db } from '@/lib/db';
import { getAuthSession } from '@/lib/auth';
import { getTier } from '@/lib/tiers';
import { getChallengeLeaderboard } from '@/lib/challenges';
import Navbar from '@/components/Navbar';
import FloatingLetters from '@/components/FloatingLetters';
import ChallengePlayClient from '@/components/ChallengePlayClient';
import { AlertCircle, ArrowRight } from 'lucide-react';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ code: string }>;
}): Promise<Metadata> {
  const { code } = await params;
  const challenge = await db.challenge.findUnique({
    where: { code: code.toLowerCase() },
    include: { creator: { select: { username: true } } },
  });

  if (!challenge) {
    return {
      title: 'Challenge Not Found — TypeRace',
      description: 'This typing challenge has expired or does not exist.',
    };
  }

  const creatorName = challenge.creator?.username || 'Deleted user';
  const title = `Beat ${creatorName}'s ${challenge.targetWpm} WPM on TypeRace!`;
  const description = `Can you type ${challenge.mode} faster than ${challenge.targetWpm} WPM (${challenge.targetAccuracy.toFixed(1)}% accuracy)? Play instantly as a guest.`;

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      type: 'website',
    },
  };
}

export default async function ChallengePage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const { code } = await params;
  const session = await getAuthSession();

  const challenge = await db.challenge.findUnique({
    where: { code: code.toLowerCase() },
    include: {
      creator: {
        select: { id: true, username: true, rating: true },
      },
    },
  });

  if (!challenge || challenge.expiresAt < new Date()) {
    return (
      <main className="min-h-screen bg-[#0F0F0F] text-slate-100 flex flex-col items-center p-4 relative overflow-hidden">
        <FloatingLetters />
        <Navbar />
        <div className="w-full max-w-lg mt-12 p-8 rounded-2xl bg-[#1A1A1A] border border-[#2A2A2A] text-center space-y-5 z-10 shadow-2xl">
          <AlertCircle className="w-12 h-12 text-amber-400 mx-auto" />
          <h1 className="text-2xl font-bold text-white">Challenge Expired or Not Found</h1>
          <p className="text-sm text-slate-400">
            Challenge links expire after 7 days or may have been typed incorrectly.
          </p>
          <Link
            href="/"
            className="min-h-[48px] px-6 py-3 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-mono text-sm font-bold inline-flex items-center gap-2 transition-colors"
          >
            Play a random race <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </main>
    );
  }

  const creatorName = challenge.creator?.username || 'Deleted user';
  const creatorTier = getTier(challenge.creator?.rating ?? 1000);
  const leaderboard = await getChallengeLeaderboard(challenge.id, challenge.creatorId, 5);
  const isCreator = Boolean(session?.user?.id && session.user.id === challenge.creatorId);
  const daysLeft = Math.max(1, Math.ceil((challenge.expiresAt.getTime() - Date.now()) / (1000 * 60 * 60 * 24)));

  return (
    <main className="min-h-screen bg-[#0F0F0F] text-slate-100 flex flex-col items-center p-4 relative overflow-hidden">
      <FloatingLetters />
      <Navbar />

      <ChallengePlayClient
        code={challenge.code}
        creatorName={creatorName}
        creatorTier={{ name: creatorTier.name, color: creatorTier.color, icon: creatorTier.icon }}
        targetWpm={challenge.targetWpm}
        targetAccuracy={challenge.targetAccuracy}
        mode={challenge.mode}
        daysLeft={daysLeft}
        paragraphPreview={challenge.paragraph}
        isAuthenticated={Boolean(session?.user?.id)}
        isCreator={isCreator}
        initialLeaderboard={leaderboard}
      />
    </main>
  );
}

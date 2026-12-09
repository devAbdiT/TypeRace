import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { db } from '@/lib/db';
import Navbar from '@/components/Navbar';
import FloatingLetters from '@/components/FloatingLetters';
import ReplayViewerClient from '@/components/ReplayViewerClient';
import type { KeyStatsMap, ReplaySample } from '@/lib/validation';

export const dynamic = 'force-dynamic';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ scoreId: string }>;
}): Promise<Metadata> {
  const { scoreId } = await params;
  const score = await db.score.findUnique({
    where: { id: scoreId },
    select: { username: true, wpm: true, accuracy: true },
  });

  if (!score) {
    return { title: 'Replay Not Found — TypeRace' };
  }

  const title = `${score.username} typed ${score.wpm} WPM on TypeRace!`;
  const description = `Watch ${score.username}'s ${score.wpm} WPM (${score.accuracy.toFixed(1)}% accuracy) typing replay on TypeRace.`;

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

export default async function ReplayPage({
  params,
}: {
  params: Promise<{ scoreId: string }>;
}) {
  const { scoreId } = await params;

  const score = await db.score.findUnique({
    where: { id: scoreId },
    include: {
      replay: true,
    },
  });

  if (!score || !score.replay || score.flagged) {
    notFound();
  }

  const samples = Array.isArray(score.replay.samples)
    ? (score.replay.samples as ReplaySample[])
    : [];

  const keyStats =
    score.keyStats && typeof score.keyStats === 'object' && !Array.isArray(score.keyStats)
      ? (score.keyStats as KeyStatsMap)
      : null;

  return (
    <main className="min-h-screen bg-[#0F0F0F] text-slate-100 flex flex-col items-center p-4 relative overflow-hidden">
      <FloatingLetters />
      <Navbar />

      <ReplayViewerClient
        scoreId={score.id}
        username={score.username}
        wpm={score.wpm}
        accuracy={score.accuracy}
        timeTaken={score.timeTaken}
        mode={score.mode}
        paragraphLength={score.paragraphLength}
        createdAt={score.createdAt.toISOString()}
        samples={samples}
        keyStats={keyStats}
      />
    </main>
  );
}

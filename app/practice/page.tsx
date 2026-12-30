import type { Metadata } from 'next'
import PageHeader from '@/components/layout/PageHeader'
import PracticeClient from '@/components/practice/PracticeClient'
import Navbar from '@/components/layout/Navbar'
import { MODE_CONFIGS, type GameModeId } from '@/lib/modes'

export const metadata: Metadata = {
  title: 'Solo Practice | TypeRace',
  description:
    'Warm up in Solo Practice with live WPM, next-key keyboard guide, and instant WPM pacing charts across Classic, Words, Time, Hard, and Amharic modes.',
  openGraph: {
    title: 'Solo Practice | TypeRace',
    description:
      'Train your typing speed and accuracy with a next-key visual keyboard and pacing chart.',
  },
}

interface PracticePageProps {
  searchParams: Promise<{ mode?: string }>
}

export default async function PracticePage({ searchParams }: PracticePageProps) {
  const sp = await searchParams
  const mode: GameModeId = sp.mode && Object.hasOwn(MODE_CONFIGS, sp.mode)
    ? sp.mode as GameModeId
    : 'classic'
  const initialParagraph = MODE_CONFIGS[mode].generateText({ length: MODE_CONFIGS[mode].defaultLength })

  return (
    <>
      <Navbar />
      <main className="mx-auto w-full max-w-5xl px-4 py-8 sm:px-6 lg:px-8 pb-24 md:pb-12">
      <PageHeader
        badge={
          <span className="inline-flex items-center rounded-full border border-sky-500/30 bg-sky-500/10 px-2.5 py-0.5 text-xs font-semibold text-sky-400">
            Solo Trainer
          </span>
        }
        title="Practice Arena"
        subtitle="Focus on rhythm and accuracy with zero pressure. Practice runs are unranked and never affect your rating."
      />
      <PracticeClient key={mode} initialMode={mode} initialParagraph={initialParagraph} />
      </main>
    </>
  )
}

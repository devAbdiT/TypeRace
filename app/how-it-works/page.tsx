import type { Metadata } from 'next'
import Link from 'next/link'
import { ShieldCheck, Calculator, Trophy, Layers, HelpCircle, ArrowRight } from 'lucide-react'
import PageHeader from '@/components/layout/PageHeader'
import FaqAccordion from '@/components/how/FaqAccordion'
import { getTier } from '@/lib/tiers'

export const metadata: Metadata = {
  title: 'How It Works | TypeRace',
  description:
    'Learn how TypeRace multiplayer rooms, WPM and accuracy math, Elo tier ladders, weekly seasons, tournaments, and server-side anti-cheat verification work.',
  openGraph: {
    title: 'How It Works | TypeRace',
    description:
      'Rules, formulas, tier ladder, and fair-play verification explained.',
  },
}

const TOC_ITEMS = [
  { id: 'rules', label: '1. Race flow' },
  { id: 'formulas', label: '2. WPM & accuracy' },
  { id: 'tiers', label: '3. Ranked tiers' },
  { id: 'seasons', label: '4. Seasons & tournaments' },
  { id: 'anticheat', label: '5. Fair play' },
  { id: 'faq', label: '6. FAQ' },
]

export default function HowItWorksPage() {
  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 lg:px-8 pb-24 md:pb-12">
      <PageHeader
        badge={
          <span className="inline-flex items-center rounded-full border border-sky-500/30 bg-sky-500/10 px-2.5 py-0.5 text-xs font-semibold text-sky-400">
            Guide &amp; Rules
          </span>
        }
        title="How TypeRace Works"
        subtitle="Everything from how your WPM is calculated to how ranked tiers, weekly seasons, and server-side verification keep every race fair."
        actions={
          <Link
            href="/play"
            className="btn-brand inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold text-white"
          >
            Start racing
            <ArrowRight className="h-4 w-4" />
          </Link>
        }
      />

      <div className="grid gap-8 lg:grid-cols-[220px_1fr]">
        {/* Sticky Desktop TOC */}
        <aside className="hidden lg:block">
          <nav
            aria-label="Table of contents"
            className="sticky top-24 rounded-2xl border p-4 space-y-1"
            style={{ backgroundColor: 'var(--bg-1)', borderColor: 'var(--border)' }}
          >
            <p className="mb-2 px-2 text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              On this page
            </p>
            {TOC_ITEMS.map((item) => (
              <a
                key={item.id}
                href={`#${item.id}`}
                className="block rounded-lg px-2.5 py-1.5 text-xs font-medium text-[var(--text-muted)] transition-colors hover:bg-white/5 hover:text-white"
              >
                {item.label}
              </a>
            ))}
          </nav>
        </aside>

        {/* Main Content */}
        <div className="space-y-10">
          {/* 1. Race flow */}
          <section id="rules" className="scroll-mt-24 space-y-4">
            <div className="flex items-center gap-2.5">
              <Layers className="h-5 w-5 text-sky-400" />
              <h2 className="font-display text-xl font-bold text-white">1. Race flow in 4 steps</h2>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              {[
                {
                  step: '01',
                  title: 'Pick a mode or join a lobby',
                  desc: 'Hit Quick Match for skill-based matchmaking, create a custom room for friends, or warm up solo in Practice.',
                },
                {
                  step: '02',
                  title: 'Synchronized 3-2-1 countdown',
                  desc: 'When the host starts or a public lobby fills up, every player gets the exact same countdown before typing unlocks.',
                },
                {
                  step: '03',
                  title: 'Live progress & anti-paste',
                  desc: 'Keystrokes stream live progress over Pusher presence channels. Pasting is blocked so every word is earned.',
                },
                {
                  step: '04',
                  title: 'Server-verified podium & replay',
                  desc: 'The server calculates official WPM, rank, and Elo changes, and saves your keystroke heatmap and replay.',
                },
              ].map((card) => (
                <div
                  key={card.step}
                  className="rounded-2xl border p-5"
                  style={{ backgroundColor: 'var(--bg-1)', borderColor: 'var(--border)' }}
                >
                  <span className="font-mono text-xs font-bold text-sky-400">STEP {card.step}</span>
                  <h3 className="mt-1 font-display text-base font-semibold text-white">{card.title}</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-[var(--text-muted)]">{card.desc}</p>
                </div>
              ))}
            </div>
          </section>

          {/* 2. WPM & Accuracy formulas */}
          <section id="formulas" className="scroll-mt-24 space-y-4">
            <div className="flex items-center gap-2.5">
              <Calculator className="h-5 w-5 text-emerald-400" />
              <h2 className="font-display text-xl font-bold text-white">2. WPM & accuracy formulas</h2>
            </div>
            <div
              className="rounded-2xl border p-6 space-y-4"
              style={{ backgroundColor: 'var(--bg-1)', borderColor: 'var(--border)' }}
            >
              <p className="text-sm text-[var(--text-muted)]">
                TypeRace uses the standard 5-character word definition so short and long words are scored consistently.
              </p>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="rounded-xl border border-[var(--border)] bg-[var(--bg-2)] p-4">
                  <p className="text-xs font-semibold uppercase tracking-wider text-sky-400">Words Per Minute (WPM)</p>
                  <p className="mt-2 font-mono text-sm text-white">
                    WPM = round((characters / 5) / (seconds / 60))
                  </p>
                </div>
                <div className="rounded-xl border border-[var(--border)] bg-[var(--bg-2)] p-4">
                  <p className="text-xs font-semibold uppercase tracking-wider text-emerald-400">Accuracy (%)</p>
                  <p className="mt-2 font-mono text-sm text-white">
                    Accuracy = ((characters - errors) / characters) × 100
                  </p>
                </div>
              </div>
            </div>
          </section>

          {/* 3. Ranked tiers */}
          <section id="tiers" className="scroll-mt-24 space-y-4">
            <div className="flex items-center gap-2.5">
              <Trophy className="h-5 w-5 text-purple-400" />
              <h2 className="font-display text-xl font-bold text-white">3. Ranked tier ladder</h2>
            </div>
            <div
              className="rounded-2xl border p-6 space-y-4"
              style={{ backgroundColor: 'var(--bg-1)', borderColor: 'var(--border)' }}
            >
              <p className="text-sm text-[var(--text-muted)]">
                New accounts start at <span className="font-mono font-semibold text-white">1000</span> rating in Silver.
                Beating higher-rated opponents earns more points; losing to lower-rated opponents costs more.
              </p>
              <div className="grid gap-3 sm:grid-cols-5">
                {[0, 1000, 1200, 1400, 1600].map((sampleRating) => {
                  const tier = getTier(sampleRating)
                  const rangeLabel =
                    tier.nextTierAt === null
                      ? `${tier.minRating}+`
                      : `${tier.minRating}–${tier.nextTierAt - 1}`
                  return (
                    <div
                      key={tier.name}
                      className="rounded-xl border border-[var(--border)] bg-[var(--bg-2)] p-3.5 text-center"
                    >
                      <div className="text-2xl">{tier.icon}</div>
                      <p className={`mt-1 text-sm font-bold ${tier.color}`}>{tier.name}</p>
                      <p className="mt-0.5 font-mono text-[11px] text-[var(--text-muted)]">
                        {rangeLabel}
                      </p>
                    </div>
                  )
                })}
              </div>
            </div>
          </section>

          {/* 4. Seasons & tournaments */}
          <section id="seasons" className="scroll-mt-24 space-y-4">
            <div className="flex items-center gap-2.5">
              <Trophy className="h-5 w-5 text-amber-400" />
              <h2 className="font-display text-xl font-bold text-white">4. Seasons & weekly tournaments</h2>
            </div>
            <div
              className="rounded-2xl border p-6 space-y-3 text-sm leading-relaxed text-[var(--text-muted)]"
              style={{ backgroundColor: 'var(--bg-1)', borderColor: 'var(--border)' }}
            >
              <p>
                <strong className="text-white">Competitive Seasons:</strong> Each season runs for 7 days starting Monday at 00:00 UTC.
                When a season concludes, Top 1, Top 3, Top 10, and Participant badges are awarded automatically, and ratings soft-reset halfway back toward 1000.
              </p>
              <p>
                <strong className="text-white">Sunday Showdown:</strong> Weekly single-elimination brackets seed registered players by rating.
                Each round is a 1v1 sprint; winners advance live on the bracket until the final match.
              </p>
            </div>
          </section>

          {/* 5. Fair play */}
          <section id="anticheat" className="scroll-mt-24 space-y-4">
            <div className="flex items-center gap-2.5">
              <ShieldCheck className="h-5 w-5 text-emerald-400" />
              <h2 className="font-display text-xl font-bold text-white">5. Server-side score verification</h2>
            </div>
            <div
              className="rounded-2xl border p-6 space-y-3 text-sm leading-relaxed text-[var(--text-muted)]"
              style={{ backgroundColor: 'var(--bg-1)', borderColor: 'var(--border)' }}
            >
              <p>
                The browser never decides your official time. Our API records when the race started on the server, subtracts the official 3.5-second countdown, and computes your elapsed time when your finish request arrives.
              </p>
              <p>
                Runs faster than <span className="font-mono text-white">250 WPM</span> are rejected automatically, and large discrepancies between client and server clocks are flagged so leaderboards and ratings stay trustworthy.
              </p>
            </div>
          </section>

          {/* 6. FAQ */}
          <section id="faq" className="scroll-mt-24 space-y-4">
            <div className="flex items-center gap-2.5">
              <HelpCircle className="h-5 w-5 text-sky-400" />
              <h2 className="font-display text-xl font-bold text-white">6. Frequently asked questions</h2>
            </div>
            <FaqAccordion />
          </section>
        </div>
      </div>
    </main>
  )
}

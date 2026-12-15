'use client'

import * as Accordion from '@radix-ui/react-accordion'
import { ChevronDown } from 'lucide-react'

const FAQ_ITEMS = [
  {
    q: 'Do I need an account to play TypeRace?',
    a: 'No. Guests can join Quick Match, create private rooms, practice solo, and play shareable challenges immediately. Creating a free account unlocks ranked rating history, seasonal badges, weekly tournaments, and your personal profile charts.',
  },
  {
    q: 'How does matchmaking find opponents?',
    a: 'Quick Match searches for an open public lobby within 150 rating points of your current rating (guests start at 1000). If none is available, a new public lobby is created automatically and starts once enough players join.',
  },
  {
    q: 'What happens if I lose connection during a race?',
    a: 'Your browser saves your active room session locally. Refreshing or reconnecting rejoins you to the same seat with your previous progress preserved, while other players continue racing uninterrupted.',
  },
  {
    q: 'Why did my score say "flagged" or fail validation?',
    a: 'Every race result is verified on the server using the official server-side start and finish timestamps. Scores exceeding human typing limits (250 WPM) are rejected, and large mismatches between client and server clocks are flagged so leaderboards stay fair.',
  },
  {
    q: 'How do seasons and soft resets work?',
    a: 'Competitive seasons run weekly from Monday 00:00 UTC. At the end of each week, top finishers earn permanent profile badges and everyone’s rating soft-resets halfway back toward 1000 so each new season stays exciting.',
  },
  {
    q: 'How are weekly tournaments structured?',
    a: 'Sunday Showdown is a single-elimination bracket seeded by current rating. Players face off 1v1 in private tournament rooms; winners advance automatically until a champion is crowned.',
  },
  {
    q: 'Do custom text rooms or practice runs count toward my rating?',
    a: 'Never. Only public Quick Match Classic races with at least two signed-in players and no flagged results affect your Elo rating or global leaderboard.',
  },
  {
    q: 'How does Amharic mode handle Fidel composition?',
    a: 'Amharic uses an Input Method Editor (IME) that composes syllables across multiple keystrokes. TypeRace listens to composition events so syllables are only scored once committed, avoiding false error penalties mid-character.',
  },
]

export default function FaqAccordion() {
  return (
    <Accordion.Root type="single" collapsible className="space-y-3">
      {FAQ_ITEMS.map((item, idx) => (
        <Accordion.Item
          key={item.q}
          value={`faq-${idx}`}
          className="overflow-hidden rounded-2xl border transition-colors"
          style={{ backgroundColor: 'var(--bg-1)', borderColor: 'var(--border)' }}
        >
          <Accordion.Header>
            <Accordion.Trigger className="group flex w-full items-center justify-between gap-4 px-5 py-4 text-left text-sm font-semibold text-white hover:bg-white/[0.02]">
              <span>{item.q}</span>
              <ChevronDown className="h-4 w-4 shrink-0 text-[var(--text-muted)] transition-transform duration-200 group-data-[state=open]:rotate-180" />
            </Accordion.Trigger>
          </Accordion.Header>
          <Accordion.Content className="px-5 pb-4 text-sm leading-relaxed text-[var(--text-muted)]">
            {item.a}
          </Accordion.Content>
        </Accordion.Item>
      ))}
    </Accordion.Root>
  )
}

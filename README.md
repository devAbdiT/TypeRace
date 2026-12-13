[![CI](https://github.com/devAbdiT/TypeRace/actions/workflows/ci.yml/badge.svg)](https://github.com/devAbdiT/TypeRace/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Live Demo](https://img.shields.io/badge/Live%20Demo-typerace.vercel.app-10B981)](https://typerace.vercel.app)

# TypeRace

**Real-time multiplayer typing battle platform with server-verified anti-cheat, Elo skill ratings, ghost replays, and installable PWA offline practice.**

<!-- Replace this placeholder once you record your ScreenToGif demo and commit it to public/demo.gif -->
> 🎬 **Hero Demo:** Record a 2-browser side-by-side race (< 10 seconds, < 8 MB) and place it at `public/demo.gif`, then embed `![TypeRace Multiplayer Demo](public/demo.gif)`.

---

## Try It

- **Live App:** [https://typerace.vercel.app](https://typerace.vercel.app) *(update with your Vercel deployment URL)*
- **Testing Alone?** Open **two browser windows** (or one normal window + one Incognito window) side by side:
  1. Create a private room in Window 1 and copy the `XXXX-1234` room code.
  2. Paste the code into Window 2 and click **Join Room**.
  3. Click **Start Race** in Window 1 and watch both progress bars, live WPM, and ranked results sync in real time.

---

## Features

### Gameplay
- **Real-Time Multiplayer (up to 8 players):** Live progress bars, leader badge, 3-2-1-GO countdown, Web Audio feedback, and confetti finish.
- **5 Game Modes:** Classic paragraphs, Words (`25` / `50`), Time (`30s` / `60s` endless stream), Hard (capitals, numbers, punctuation), and **Amharic** (Ethiopic IME composition + syllable-aware WPM).
- **Custom Text & Code Snippets:** Paste custom paragraphs (sanitized and unranked), race curated quotes, or type JavaScript/Python/C++ snippets with `Enter` + `Tab` indentation skipping.

### Competitive
- **Public Quick Match:** Elo-based matchmaking (`±150` rating window) with automatic lobby countdowns and solo practice while waiting.
- **Elo Skill Ratings & Tiers:** Bronze → Diamond tiers with `K=48` placement calibration for new players (`< 10` ranked races) and `K=32` thereafter.
- **Daily Challenge:** Deterministic UTC daily paragraph (`YYYY-MM-DD` hash), one official attempt per day, consecutive-day streaks, and Today/Yesterday leaderboards.

### Practice
- **Ghost Racing:** Race against a `requestAnimationFrame`-interpolated ghost of your personal best run with live ahead/behind delta.
- **Interactive Replay Viewer:** Shareable `/replay/[scoreId]` playback with `0.5x` / `1x` / `2x` speed, play/pause, and timeline scrubber.
- **Profile Analytics & Heatmap:** Recharts WPM/accuracy history, weak-key detection, and a QWERTY per-key accuracy heatmap.

### Platform
- **Resilient Reconnection:** Pusher presence channels + `localStorage` session restore so mid-race refreshes keep your exact cursor position; automatic host transfer if the host drops.
- **Installable PWA & Mobile Typing:** Serwist service worker, `/offline` solo practice fallback, hidden mobile `<input>` with autocorrect disabled, and `visualViewport` keyboard scrolling.
- **Production Observability:** Sentry error boundaries, Vercel Analytics & Speed Insights, structured JSON logging, and `/api/health` uptime monitoring.

---

## Tech Stack

| Layer | Technology | Why I Chose It |
| --- | --- | --- |
| **Framework** | Next.js 16 (App Router) + React 19 + TypeScript | Server Components for fast leaderboards/profiles, co-located API routes, and end-to-end type safety. |
| **Database & ORM** | Neon PostgreSQL + Prisma 7 (`@prisma/adapter-pg`) | Serverless Postgres with free database branching for isolated E2E tests and strict Prisma migrations. |
| **Real-Time** | Pusher Channels (Presence) | Managed WebSockets that work cleanly with stateless Vercel serverless functions without running a custom socket server. |
| **Rate Limiting** | Upstash Redis (`@upstash/ratelimit`) | Serverless HTTP Redis sliding-window counters that persist across cold starts (with fail-open resilience). |
| **Auth** | NextAuth.js (GitHub & Google OAuth) | Database-backed sessions with optional guest play so anyone can race without signing up first. |
| **Testing** | Vitest + Playwright | Fast pure-function unit tests (`lib/`) + real two-browser Chromium E2E race verification. |
| **Observability** | Sentry + Vercel Analytics + Serwist PWA | 10% trace sampling, hidden source maps, privacy-bucketed custom events, and offline solo practice. |

---

## Architecture

```mermaid
flowchart LR
  B1["Player Browser 1<br/>(React + TypingBox)"] -->|"HTTPS POST /api/*"| V["Next.js 16 on Vercel<br/>(App Router + API Routes)"]
  B2["Player Browser 2<br/>(React + ProgressBars)"] -->|"HTTPS POST /api/*"| V
  V -->|"SQL (Prisma 7)"| DB[("Neon PostgreSQL<br/>Rooms, Players, Scores, Replays")]
  V -->|"Sliding Window Check"| RD[("Upstash Redis<br/>Rate Limits")]
  V -->|"Trigger Events (TLS)"| PU["Pusher Channels<br/>(presence-room-*)"]
  PU -->|"WebSocket Broadcast"| B1
  PU -->|"WebSocket Broadcast"| B2
  V -->|"Errors & Traces (10%)"| SE["Sentry"]
  B1 -->|"Client Errors"| SE
```

---

## How Real-Time Works

Every keystroke updates local React state immediately for zero-latency visual feedback, while network updates are throttled to once every **200 ms** via a `useRef` timer. The browser sends progress to `/api/progress`, which validates speed against `MAX_HUMAN_WPM`, persists it to Neon Postgres, and triggers a Pusher `progress-update` event on `presence-room-{roomId}` so all other players' progress bars animate smoothly.

```mermaid
sequenceDiagram
  participant P1 as Player 1 Browser
  participant API as Next.js /api/progress
  participant DB as Neon Postgres
  participant Pusher as Pusher Presence Channel
  participant P2 as Player 2 Browser

  P1->>P1: Keystroke updates local cursor & WPM immediately
  Note over P1: 200ms ref throttle batches rapid keystrokes
  P1->>API: POST /api/progress (roomId, playerId, progress, wpm)
  API->>API: Upstash rate limit + Zod + anti-cheat speed check
  API->>DB: UPDATE Player progress & server-bounded WPM
  API->>Pusher: trigger("presence-room-{id}", "progress-update", payload)
  Pusher-->>P2: WebSocket push "progress-update"
  P2->>P2: Update Player 1 progress bar (CSS transition 300ms)
```

---

## Engineering Decisions & Tradeoffs

1. **Server-Side Anti-Cheat (`lib/antiCheat.ts`):** Client-reported WPM and timestamps are never trusted. `/api/finish` records `finishedAt = new Date()` on the server, subtracts `COUNTDOWN_MS`, rejects runs faster than `MAX_HUMAN_WPM` (`250 WPM`) with `422`, and flags scores whose client WPM diverges by `> 15%` (keeping them off leaderboards and Elo calculations).
2. **Lazy Deadlines on Serverless (`lib/raceLifecycle.ts`):** Vercel serverless functions cannot hold long-lived `setTimeout` timers. Instead, `shouldFinalize()` checks `RACE_MAX_MS` (`2 min`) and `FINISH_GRACE_MS` (`30s` after first finisher) lazily on `/api/progress`, `/api/finish`, `GET /api/rooms/[roomId]`, and client-triggered `/api/rooms/[roomId]/check`.
3. **Idempotent Race Finalization:** Concurrent finish requests could double-award Elo ratings or duplicate `race-finished` broadcasts. `finalizeRace()` uses an atomic `prisma.room.updateMany({ where: { id, status: 'IN_PROGRESS' }, data: { status: 'FINISHED' } })` and only proceeds when `count === 1`, then updates all Elo ratings inside a single `prisma.$transaction`.
4. **Redis Rate Limiting with Fail-Open (`lib/rateLimit.ts`):** In-memory `Map` rate limiters reset across serverless invocations. Upstash Redis enforces sliding windows per IP/player (`5/min` room create, `10/sec` progress), failing open with a structured log if Redis is unreachable so legitimate players are never locked out.
5. **Free-Tier Guard Rails:** Sentry samples `10%` of traces and deletes source maps after upload; `/api/cleanup` prunes old rooms/replays (preserving personal bests); `lib/pusher.ts` logs a warning if a single race exceeds `150` Pusher messages.

---

## Local Setup

### Prerequisites
- Node.js `20.9+`
- PostgreSQL database (free tier at [neon.tech](https://neon.tech))
- [Pusher Channels](https://pusher.com) app (free sandbox tier)
- [Upstash Redis](https://upstash.com) database (free tier)

### Installation

```bash
git clone https://github.com/devAbdiT/TypeRace.git
cd TypeRace
npm install
cp .env.example .env
```

### Environment Variables (`.env.example`)

| Variable | Required | Description |
| --- | --- | --- |
| `DATABASE_URL` | Yes | Neon PostgreSQL direct connection string (`sslmode=require`). |
| `DATABASE_URL_POOLED` | Optional | Neon pooled connection string for serverless runtime. |
| `NEXT_PUBLIC_PUSHER_KEY` | Yes | Public Pusher app key used by the browser client. |
| `NEXT_PUBLIC_PUSHER_CLUSTER` | Yes | Pusher cluster (e.g., `eu`, `us2`, `ap2`). |
| `PUSHER_APP_ID` | Yes | Server-side Pusher App ID. |
| `PUSHER_KEY` | Yes | Server-side Pusher key. |
| `PUSHER_SECRET` | Yes | Server-side Pusher secret (never exposed to browser). |
| `PUSHER_CLUSTER` | Yes | Server-side Pusher cluster. |
| `UPSTASH_REDIS_REST_URL` | Yes | Upstash Redis REST URL for rate limiting. |
| `UPSTASH_REDIS_REST_TOKEN` | Yes | Upstash Redis REST token. |
| `CRON_SECRET` | Yes | Bearer secret protecting `/api/cleanup`. |
| `NEXTAUTH_URL` | Yes | App base URL (`http://localhost:3000` locally). |
| `NEXTAUTH_SECRET` | Yes | Random secret (`openssl rand -base64 32`). |
| `GITHUB_ID` / `GITHUB_SECRET` | Optional | GitHub OAuth app credentials for sign-in. |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` | Optional | Google OAuth app credentials for sign-in. |
| `NEXT_PUBLIC_SENTRY_DSN` / `SENTRY_DSN` | Optional | Sentry DSN for error tracking. |
| `SENTRY_AUTH_TOKEN` / `SENTRY_ORG` / `SENTRY_PROJECT` | Optional | Used during production build to upload & strip source maps. |

### Database Migration, Demo Seed & Run

```bash
npx prisma migrate dev
npx prisma db seed
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). The seed script creates 20 clearly marked `(Demo Account)` users, ranked ratings, global scores, and today's daily leaderboard.

---

## Testing

```bash
# Unit & mocked API route tests (Vitest)
npm test

# Lint & TypeScript check
npm run lint
npx tsc --noEmit

# End-to-end multiplayer browser tests (Playwright + Chromium)
# Configure .env.test with a separate Neon test branch before running
npx playwright test
```

---

## Observability & Free-Tier Limits

- **Error Tracking (Sentry):** Client, server, and edge configs sample 10% of traces (`tracesSampleRate: 0.1`), hide source maps from public bundles, and ignore expected `400`/`429` responses. Check usage: **Sentry → Settings → Usage & Billing** (5k errors/mo).
- **Analytics & Performance (Vercel):** `<Analytics />`, `<SpeedInsights />`, and privacy-bucketed `track()` events (ad blockers may block client analytics, which is expected).
- **Health Check & Uptime:** `GET /api/health` runs `SELECT 1` and checks Pusher env vars, returning `503` if Postgres is unreachable. Point **UptimeRobot** (5-minute interval) at `/api/health`.
- **Structured Logs:** `lib/logger.ts` outputs single-line JSON (`timestamp`, `route`, `message`) searchable in **Vercel → Logs**.
- **Quotas:** Pusher (`200k` msgs/day), Neon (`0.5 GB` storage), Upstash (`10k` commands/day).

---

## Roadmap & Known Limitations

- **Known Limitations:**
  - Two separate accounts controlled by one person in a public lobby is not prevented at the hardware level (same `userId` is blocked from joining twice).
  - Vercel Hobby cron jobs run at most once daily (`0 3 * * *`), so mid-race timeouts rely on lazy checks during active requests.
  - Amharic mode uses space-separated words per minute (`words / mins`) rather than `chars / 5` because Ethiopic fidels represent full syllables.
- **Planned:**
  - Tournament bracket mode and team 2v2 relays.
  - Custom keyboard sound packs.

---

## License

MIT — see [LICENSE](LICENSE).

Built by **Abdi T.** · [GitHub](https://github.com/devAbdiT)

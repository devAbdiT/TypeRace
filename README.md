[![CI](https://github.com/devAbdiT/TypeRace/actions/workflows/ci.yml/badge.svg)](https://github.com/devAbdiT/TypeRace/actions/workflows/ci.yml)

# TypeRace

Real-time multiplayer typing battle platform built with Next.js 16, Prisma 7, Neon PostgreSQL, Pusher, NextAuth, and Recharts.

## Running Tests

- **Unit & mocked API tests:** `npm test` (Vitest)
- **End-to-end browser tests:** `npx playwright test` (configure `.env.test` with a separate Neon `test` database branch)

This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Observability & Free-Tier Limits

- **Error Tracking (Sentry):** Client, server, and edge configs sample 10% of traces (`tracesSampleRate: 0.1`), hide source maps from public bundles (`deleteSourcemapsAfterUpload: true`), and ignore expected `400`/`429` responses.
  - Check usage: **Sentry Dashboard → Settings → Usage & Billing** (Free tier: 5,000 errors/month, 10,000 performance transactions/month).
- **Analytics & Performance (Vercel):** `<Analytics />`, `<SpeedInsights />`, and privacy-safe custom events via `track()` (ad blockers may block client-side analytics for some visitors, which is normal).
  - Check usage: **Vercel Project → Analytics / Speed Insights**.
- **Health Check & Uptime:** `GET /api/health` runs `SELECT 1` against Postgres and checks Pusher env vars, returning `503` if the database is unreachable. Point **UptimeRobot** (free tier: 5-minute HTTP monitor) at `https://your-domain.com/api/health` for email alerts.
- **Structured Logs:** Server routes log single-line JSON via `lib/logger.ts` (`timestamp`, `route`, `message`) so errors and warnings are searchable in **Vercel Project → Logs**.
- **Free-Tier Quotas to Watch:**
  - **Pusher Channels:** 200,000 messages/day, 100 max concurrent connections (`dashboard.pusher.com` → App → Stats). A warning is logged if any race exceeds 150 Pusher messages.
  - **Neon PostgreSQL:** 0.5 GB storage, 190 compute hours/month (`console.neon.tech` → Project → Usage).
  - **Upstash Redis:** 10,000 commands/day (`console.upstash.com` → Database → Data/Metrics).

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.

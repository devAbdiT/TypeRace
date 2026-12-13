# Contributing to TypeRace

1. Fork the repository and create a feature branch from `main` (`feat/your-feature`).
2. Copy `.env.example` to `.env`, configure your local Postgres/Pusher/Redis keys, and run `npx prisma migrate dev`.
3. Keep business logic pure inside `lib/` and add unit tests (`*.test.ts`) for new calculations.
4. Run `npm run lint`, `npx tsc --noEmit`, and `npm test` before committing.
5. Follow [Conventional Commits](https://www.conventionalcommits.org/) (e.g., `feat: ...`, `fix: ...`, `docs: ...`).
6. Open a Pull Request against `main` with a clear summary of changes and screenshots if UI changed.

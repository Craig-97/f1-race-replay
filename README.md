# F1 Race Replay

Rewatch Formula 1 races as live telemetry: every car on a track map drawn from real position
data, a broadcast-style timing tower, tyre strategy and gaps, with playback and scrubbing.

Built with Next.js 16 (App Router, Cache Components, React Compiler), Motion and Tailwind CSS,
using data from [OpenF1](https://openf1.org).

> Work in progress.

## Getting started

Needs Node.js 24 (see `.nvmrc`). No API keys or environment variables.

```bash
npm install
npm run dev        # http://localhost:3000
```

## Scripts

| Script                 | What it does                                            |
| ---------------------- | ------------------------------------------------------- |
| `npm run dev`          | Development server on port 3000                         |
| `npm run build`        | Production build (also checks prerendering and caching) |
| `npm run start`        | Serves the production build                             |
| `npm test`             | Vitest in watch mode (`npx vitest run` for one run)     |
| `npm run typecheck`    | Generates route types, then `tsc --noEmit`              |
| `npm run lint`         | ESLint                                                  |
| `npm run format:check` | Prettier                                                |
| `npm run shots`        | Screenshots for visual QA (`scripts/qa/shots.mts`)      |

## Disclaimer

This is an unofficial fan project and is not associated in any way with the Formula 1 companies.
F1, FORMULA ONE, FORMULA 1, FIA FORMULA ONE WORLD CHAMPIONSHIP, GRAND PRIX and related marks are
trade marks of Formula One Licensing B.V.

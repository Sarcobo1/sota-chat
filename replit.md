# Synapse

A premium social platform for AI/ML engineers — GitHub + Instagram + Telegram + X/Twitter for AI.

## Run & Operate

- `pnpm --filter @workspace/api-server run dev` — run the API server (port 8080)
- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run typecheck:libs` — build composite libs (run before api-server typecheck after DB schema changes)
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from the OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- Required env: `DATABASE_URL` — Postgres connection string

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- Frontend: React 19 + Vite 7 + Tailwind CSS v4 + framer-motion + wouter
- API: Express 5 (port 8080, path `/api`)
- DB: PostgreSQL + Drizzle ORM
- Validation: Zod (`zod/v4`), `drizzle-zod`
- API codegen: Orval (from OpenAPI spec → Zod schemas + React Query hooks)
- Build: esbuild (ESM bundle)

## Where things live

- `lib/api-spec/openapi.yaml` — OpenAPI spec (source of truth for all endpoints)
- `lib/api-spec/orval.config.ts` — Orval codegen config
- `lib/api-zod/src/generated/api.ts` — generated Zod schemas (auto-generated, do not edit)
- `lib/api-zod/src/index.ts` — barrel (only exports `./generated/api`; kept minimal to avoid TS2308 collisions)
- `lib/api-client-react/src/generated/` — generated React Query hooks (auto-generated)
- `lib/db/src/schema/` — Drizzle table definitions (users, posts, stories, models, papers, messages, notifications, rooms)
- `artifacts/api-server/src/routes/` — Express route handlers
- `artifacts/synapse/src/` — React frontend
- `artifacts/synapse/src/index.css` — full dark theme (void background `#050508`, purple `#7c3aed`, cyan `#06b6d4`)
- `artifacts/synapse/src/pages/` — Feed, Explore, Models, Papers, Benchmarks, Rooms, Messages, Notifications, Profile
- `artifacts/synapse/src/components/` — Layout (sidebar nav), PostCard, StoryRing, ComposePost

## Architecture decisions

- **Dark-only theme**: Synapse is dark-mode only. CSS vars are set identically in `:root` and `.dark` so no mode switching is needed. The `<html>` element has `color-scheme: dark`.
- **Orval `indexFiles: false`**: Prevents Orval from regenerating `lib/api-zod/src/index.ts`. The codegen script manually patches the barrel after `orval` runs to avoid TS2308 duplicate-export collisions (path+query param endpoints generate `GetXxxParams` in both api.ts and types/).
- **Composite libs built before leaf typechecks**: `pnpm run typecheck:libs` must run before `@workspace/api-server` typecheck, because lib/db is a composite package and api-server depends on its emitted declarations.
- **Mock data for MVP**: All pages render with realistic mock data. API routes are wired up and the DB schema is pushed; hooking real data to the frontend is the next step.
- **Routes return `void`**: Express 5 with strict TS requires async route handlers to not return Response values. Use `res.json(...); return;` pattern, not `return res.json(...)`.

## Product

- **Feed** — social posts with stories (24h expiry), compose box, like/repost/comment/share
- **Model Hub** — browse and search open-source AI models with parameter counts, tags, licenses, download counts
- **Papers Hub** — ML papers with arXiv links, authors, tags, trending filters
- **Benchmark Battles** — head-to-head model comparisons with live and completed battles
- **Live Rooms** — real-time audio rooms for live coding sessions, paper reads, training runs
- **Messages** — direct messages between users
- **Notifications** — likes, follows, comments, reposts, model milestones, battle results
- **Profile** — user page with posts, models, papers tabs, follower/following counts

## Gotchas

- After changing `lib/db/src/schema/`, always run `pnpm --filter @workspace/db run push` then `pnpm run typecheck:libs` before typechecking the api-server.
- After changing `lib/api-spec/openapi.yaml`, run `pnpm --filter @workspace/api-spec run codegen`. This auto-patches `lib/api-zod/src/index.ts`.
- Never name OpenAPI component schemas with operation-shaped names like `<OperationPascal>Response` or `<OperationPascal>Body` — Orval auto-generates those names and you'll get TS2308 duplicate-export collisions.
- The codegen script patches `lib/api-zod/src/index.ts` after orval runs because orval regenerates it with both `./generated/api` and `./generated/types` exports, which causes TS2308 for endpoints with both path and query params.

## User preferences

_Populate as you build — explicit user instructions worth remembering across sessions._

# NeedIt Bot

A Telegram social marketplace where users post their needs, questions, and tasks — and the community responds with advice, recommendations, and solutions.

## Run & Operate

- `pnpm --filter @workspace/api-server run dev` — run the API server + Telegram bot (port 5000)
- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from the OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- Required env: `DATABASE_URL` — Postgres connection string
- Required env: `TELEGRAM_BOT_TOKEN` — Telegram bot token from @BotFather
- Required env: `ADMIN_SECRET` — Admin panel secret header (`needit-admin-2026`)

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- Telegram Bot: Telegraf v4
- API: Express 5
- DB: PostgreSQL + Drizzle ORM
- Validation: Zod (`zod/v4`), `drizzle-zod`
- API codegen: Orval (from OpenAPI spec)
- Build: esbuild (CJS bundle)
- Admin Panel: React + Vite + TailwindCSS

## Where things live

- Bot code: `artifacts/api-server/src/bot/`
  - `index.ts` — main bot handlers and command logic
  - `i18n.ts` — English/Russian translations
  - `moderation.ts` — content filter (banned patterns)
  - `achievements.ts` — achievement system
  - `db-helpers.ts` — database query helpers
- DB schema: `lib/db/src/schema/` (users, posts, responses, votes, savedPosts, reports, achievements, notifications, adminUsers, userSessions)
- Admin API routes: `artifacts/api-server/src/routes/admin.ts`
- Admin Panel: `artifacts/admin-panel/src/App.tsx`

## Architecture decisions

- Bot runs in long-polling mode (not webhook) — simpler setup, works without public HTTPS
- Admin panel auth: `x-admin-secret` header (set `ADMIN_SECRET` env var)
- Content moderation: pattern-based local filter (no external API needed)
- Achievement system: event-driven, checked after each user action
- Premium via @tribute — external link, admin can manually grant premium via admin panel

## Product

- **Feed** — browse requests one by one, vote, reply, save, report
- **Create** — 10-category request creation with moderation filter
- **Trending** — top posts from last 24 hours by likes + replies
- **Profile** — rating, stats, achievements, manage own posts
- **Leaderboard** — top 10 users by rating
- **Notifications** — real-time alerts for replies
- **Settings** — language (EN/RU), notifications toggle, anonymous mode
- **Premium** — via @tribute: pin posts, boost visibility, premium badge
- **Admin Panel** — `/admin/` dashboard: stats, user management (ban/unban/premium/message), post moderation (hide/pin), report review, broadcast

## User preferences

- English interface by default, Russian available in bot settings
- Payment via @tribute
- No emojis in admin panel labels

## Gotchas

- Bot token must be set in `TELEGRAM_BOT_TOKEN` secret before starting
- Admin panel is at `/admin/` path, requires `x-admin-secret: needit-admin-2026` header for API calls
- Content filter blocks masked variants (s3x, c0caine, etc.) — runs before every post/reply
- Run `pnpm --filter @workspace/db run push` after any schema change

## Pointers

- See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details
- @tribute integration: set up a tribute page at tribute.tg with your bot's name

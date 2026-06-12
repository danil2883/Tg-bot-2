---
name: NeedIt Bot Architecture
description: Key decisions and gotchas for the NeedIt Telegram bot project
---

## Bot setup
- Telegraf runs in long-polling mode inside the api-server artifact (not a separate service)
- Bot launched in `artifacts/api-server/src/index.ts` after `app.listen`
- Bot token: `TELEGRAM_BOT_TOKEN` secret

## Admin panel
- Path: `/admin/` (react-vite artifact at `artifacts/admin-panel`)
- Auth: `x-admin-secret` header, value is `ADMIN_SECRET` env var (shared: `needit-admin-2026`)
- Routes defined in `artifacts/api-server/src/routes/admin.ts`
- Direct fetch calls (no codegen), api helper in `artifacts/admin-panel/src/lib/api.ts`

## Moderation
- Local pattern-based filter in `artifacts/api-server/src/bot/moderation.ts`
- Checks direct words + masked variants (l33t speak) + context patterns
- Auto-hides posts after 5 reports

## Premium
- Via @tribute (external link: https://tribute.tg/needitbot)
- Admin can manually grant premium via admin panel POST /admin/users/:id/premium
- Premium check in bot: `user.isPremium` field

## i18n
- English default, Russian via settings toggle
- All strings in `artifacts/api-server/src/bot/i18n.ts`
- Language stored per-user in DB, toggled via callback_query `toggle_language`

**Why:** Long-polling avoids webhook/HTTPS setup complexity for development. Admin secret header is simpler than full auth for an internal tool.

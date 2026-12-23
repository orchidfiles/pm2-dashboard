# pm2-dashboard — architecture and project structure

## Purpose

Self-hosted web dashboard for PM2, published as the `pm2-dashboard` npm package. Runs on the same server as PM2 and talks to the local PM2 daemon. No cloud or external services.

Implemented: process list with CPU/RAM/status, start/stop/restart (single and bulk), first-run setup, login. Logs, metrics history, and realtime updates are not implemented yet: `modules/logs`, `modules/metrics`, `modules/websocket` are empty stubs.

## Monorepo (pnpm workspace)

```
repo/
├── apps/
│   ├── api/          # NestJS backend (Express platform)
│   └── web/          # Vite + Svelte 5 SPA (no SvelteKit)
├── packages/
│   ├── shared/       # Shared types, enums, constants, Node helpers
│   ├── dev-kit/      # eslint, tsconfig, vitest configs
│   └── pm2-dashboard/ # Published npm package, excluded from the workspace
└── scripts/          # build-package, check-licenses
```

## apps/api — NestJS backend

- `src/app.ts` — `createApp()`: builds the Nest app, configures session and global pipes/filters. Used by `src/main.ts` (dev) and by the package CLI.
- `src/bootstrap.ts` — `AppBootstrap`: `trust proxy` = `loopback`, `express-session` with `secure: 'auto'`, global `/api` prefix.
- `src/common/core/` — `AppConfigService` (env: `API_PORT`, `WEB_PORT`, `APP_HOST`, `DB_PATH`, `NODE_ENV`), `DrizzleService`, `AppSettingsService`.
- `src/database/` — Drizzle schema (`users`, `settings`, `sessions`), `SqliteSessionStore`. Migrations live in `drizzle/` and run on startup.
- `src/modules/auth/` — `setup.controller.ts` (first-run account creation, guarded by a one-time setup token), `auth.controller.ts` (login/logout/me), `SessionGuard`.
- `src/modules/processes/` — PM2 API via the `pm2` package (`connect`, `list`, `start/stop/restart`). Processes are addressed by numeric `pm_id`.
- Tests: `tests/unit/`, `tests/integration/` (Vitest).

Storage: SQLite at `~/.pm2-dashboard/data.db` unless `DB_PATH` / `--db` is set. Secrets (session secret, setup token) live in the `settings` table; no `.env`.

## apps/web — Svelte SPA

- `src/App.svelte` — top-level routing between setup, login, and processes pages.
- `src/features/{auth,processes}/` — pages and feature components.
- `src/shared/api/` — `ApiClient` and per-domain static API classes.
- `src/components/ui/`, `src/layouts/` — shared components and header/footer.
- UI stack: Tailwind 4 (`@tailwindcss/vite`), Skeleton v4 (`wintry` theme), icons via `unplugin-icons` + `@iconify-json/lucide`.

## packages/pm2-dashboard — npm package

- `bin/pm2-dashboard.js` — CLI (`--port`, `--host`, `--db`, `--public-url`). Calls `createApp()` from the bundled API, serves `dist/web` statically and returns `index.html` for non-`/api` paths.
- `scripts/build-package/build-package.sh` (`pnpm package:build`) builds shared, api, web, copies them into `dist/`, and rewrites `@pm2-dashboard/shared` imports to relative paths.

## Reverse proxy and sub-paths

The app always serves from `/`; the proxy strips any sub-path. The CLI rewrites `<base href>` in `index.html` to the path of `--public-url`, and the web app resolves API calls and navigation against `document.baseURI`. Session cookies become `Secure` only when a loopback proxy sends `X-Forwarded-Proto: https`.

## Code rules

- pnpm only, no npm or yarn.
- Shared request/response types (`ActionResult`, `CheckTokenResult`, `SetupStatusResult`, etc.) live in `packages/shared/src/types/`. Do not declare them locally in controllers or frontend files.
- `@pm2-dashboard/shared` is the default entry for API and Node.js code (includes Node-only helpers like `Infra`). `@pm2-dashboard/shared/frontend` is browser-safe (types, enums, constants). The web app imports only from `/frontend`.
- API routes are defined once in `packages/shared/src/constants/routes.ts` and used by web API classes and integration tests.
- `AppSettingsService` exposes typed domain methods only (`getSessionSecret()`, `isSetupCompleted()`, ...). Generic get/set stay private.
- Mock data lives in `apps/web/src/mocks/`, enabled by `VITE_MOCK=true` (`pnpm --filter @pm2-dashboard/web run start:mock`). Do not put mocks into `src/shared/api/`.
- Process actions in the UI: `online` → Stop + Restart; `stopped` / `errored` → Start only.
- Bulk actions apply to all processes: `POST /api/processes/bulk/:action`, no request body.
- Web URLs resolve against `document.baseURI` (sub-path deployments). Do not reformat `<base href="/" />` in `apps/web/index.html`: the CLI replaces it as an exact string.

## Gotchas

- `pre-commit` runs `git add -A`: every working-tree change ends up in the commit.
- `NODE_MODULE_VERSION` mismatch in tests: run `pnpm rebuild better-sqlite3` after switching Node.
- Building and running the npm package locally, nginx check, silent exit with code 1: [docs/local-package-testing.md](docs/local-package-testing.md).

# Changelog

## 0.2.2 - 2026-12-23

**What's new**
- `--public-url` flag (or `PUBLIC_URL` env) for running behind a reverse proxy: the setup URL points to your domain, sub-paths like `https://example.com/pm2/` work
- VPS setup guide in README with nginx configs for a subdomain and a sub-path
- Node 26 support (`better-sqlite3` 12.11.1)

**Fixed**
- login behind an HTTPS reverse proxy: the session cookie is marked `Secure` based on `X-Forwarded-Proto` from a local proxy
- 404 on `/setup` and other pages when the package is installed under a dot-directory such as `~/.nvm` or `~/.local`

## 0.2.1 - 2026-03-18

**What's new**
- restart button shown only when a process is online; action buttons switched to outlined style
- processes screenshot in README

**Fixed**
- bulk actions returning 500: `/bulk/:action` was shadowed by `/:id/:action`
- pm2 connection stays open for the lifetime of the service instead of reconnecting per request
- uptime and memory formatters handling zero/null values

## 0.2.0 - 2026-03-18

**What's new**
- authentication: one-time setup token printed to the console on first run, then username/password login
- setup and login pages
- data stored in SQLite (`~/.pm2-dashboard/data.db`), sessions persist across restarts
- API rewritten with NestJS and Drizzle ORM

## 0.1.0 - 2026-03-14

First release.

**What works**
- process list with CPU, RAM, status, uptime, restart counters
- start, stop, restart from the browser
- `npx pm2-dashboard` to run

**Requires**
- Node.js >= 22
- PM2 on the same server

No authentication in this version: anyone who can reach the port controls your processes. Listens on `127.0.0.1:3000` by default.

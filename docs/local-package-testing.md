# Local package testing

How to build the npm package and run it behind nginx without a server.

## Build

```bash
pnpm run package:build
```

Builds shared, API, and web into `packages/pm2-dashboard/dist/` and rewrites `@pm2-dashboard/shared` imports in `dist/api/` to relative paths.

## Install package dependencies

`packages/pm2-dashboard` is outside the pnpm workspace. pnpm 10 skips dependency build scripts, so the `better-sqlite3` binary is fetched by running its install script directly:

```bash
cd packages/pm2-dashboard
pnpm install --ignore-workspace --no-lockfile
cd node_modules/better-sqlite3 && pnpm run install
```

Repeat the last step after switching Node. End users install with `npm install -g pm2-dashboard`, where install scripts run by default.

## Run

```bash
node packages/pm2-dashboard/bin/pm2-dashboard.js --db=/tmp/pm2d/test.db
```

Use a separate `--db` to get a fresh setup token. A running PM2 daemon (`pm2 ping`) is needed for the process list.

## Check behind nginx

`/tmp/pm2d/nginx.conf` covers root and sub-path deployments. `X-Forwarded-Proto https` emulates TLS termination; browsers accept `Secure` cookies on `http://localhost`.

```nginx
events {}
pid /tmp/pm2d/nginx.pid;
error_log /tmp/pm2d/logs/error.log;

http {
    access_log /tmp/pm2d/logs/access.log;

    server {
        listen 8080;

        location /pm2/ {
            proxy_pass http://127.0.0.1:3000/;
            proxy_set_header Host $host;
            proxy_set_header X-Forwarded-Proto https;
        }

        location / {
            proxy_pass http://127.0.0.1:3000;
            proxy_set_header Host $host;
            proxy_set_header X-Forwarded-Proto https;
        }
    }
}
```

```bash
mkdir -p /tmp/pm2d/logs
nginx -p /tmp/pm2d -c /tmp/pm2d/nginx.conf
node packages/pm2-dashboard/bin/pm2-dashboard.js --db=/tmp/pm2d/subpath.db --public-url=http://localhost:8080/pm2/
nginx -p /tmp/pm2d -c /tmp/pm2d/nginx.conf -s stop
```

Expected: the setup URL points to `/pm2/setup?token=...`, assets and `/pm2/api/*` return 200, `connect.sid` has `Secure`, and the session survives a reload.

## Silent exit with code 1

The CLI sets `NODE_ENV=production`, which disables the Nest logger, so startup errors are not printed. To see the error, import `dist/api/app.js` with `NODE_ENV=test` and call `createApp()`. The usual cause is a `better-sqlite3` binary built for another Node version.

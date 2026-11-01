# Deploying Astrivo

Astrivo is two Node processes plus PostgreSQL:

| Piece | Where | Port |
| --- | --- | --- |
| Next.js web app (UI + HTTP API) | `apps/web` | 3000 |
| Socket.IO realtime gateway | `apps/realtime` | 4001 |
| Public entrypoint (`deploy/Caddyfile`) | same container | 8080 |

**Both Node processes must share one hostname.** The gateway authenticates sockets by reading the
session cookie out of the WebSocket handshake (`apps/realtime/src/index.ts`), and that cookie is
host-only with `SameSite=Lax`. Serving the web app on one domain and the gateway on another makes
every socket connection fail as `UNAUTHENTICATED`. The supplied `Dockerfile` therefore runs Caddy on
a single public port and proxies `/socket.io` to the gateway — this is the supported topology.

### Which platform to pick

- **Render** — recommended first deploy: Docker builds from the repo root, one public port, managed
  Postgres in the same dashboard, and a Shell for migrations. Free instances sleep (sockets drop);
  the paid Starter instance does not.
- **Railway** — same flow (Docker + Postgres plugin + shell), usage-billed.
- **Fly.io or any VPS with Docker** — cheapest at scale, you own TLS and backups.
- **Vercel alone cannot host this backend**: it does not run long-lived WebSocket servers.

> Do not run `pnpm db:seed` or `pnpm db:reset` against production. They create demo accounts/Hubs
> and can destroy data.

---

## 1. Environment

Copy `.env.example` and fill in production values:

```bash
cp .env.example .env
openssl rand -hex 32   # use one value for AUTH_SECRET, a different one for INTERNAL_GATEWAY_SECRET
```

| Variable | Production value |
| --- | --- |
| `NODE_ENV` | `production` |
| `APP_URL` | your public URL, e.g. `https://astrivo.example.com` |
| `DATABASE_URL` | managed PostgreSQL URL (add `?sslmode=require` for hosted DBs) |
| `AUTH_SECRET` | 32+ random bytes |
| `INTERNAL_GATEWAY_SECRET` | 32+ random bytes, **must match** between web and gateway (min 16 chars) |
| `NEXT_PUBLIC_REALTIME_URL` | leave **empty** for the supported single-host setup (the browser connects to the page's own origin); set it only when deliberately splitting hosts |
| `REALTIME_ALLOWED_ORIGINS` | optional extra origins, comma separated |
| `REDIS_URL` | required only when running more than one gateway instance |
| `EMAIL_DEV_MODE` | `false` |
| `SMTP_URL` | `smtp://user:pass@host:587` — without it verification/reset mail is recorded as failed |
| `EMAIL_FROM` | `Astrivo <noreply@your-domain>` |
| `LIVEKIT_URL` / `LIVEKIT_API_KEY` / `LIVEKIT_API_SECRET` | optional; without them voice/video reports "not configured" (HTTP 503), never a fake session |
| `FEATURE_*` | leave `FEATURE_UPLOADS`/`FEATURE_PUSH`/`FEATURE_AI` off unless built |

`NEXT_PUBLIC_REALTIME_URL` is inlined into the browser bundle at build time, but it is optional here:
left empty, the client opens the socket against its own origin, and server-side checks fall back to
the co-located gateway on `localhost:4001`.

---

## 2. Option A — one server with Docker (recommended, full control)

Requirements: a Linux host with Docker + Compose, 2 GB RAM, a domain pointing at it.

```bash
git clone <your-repo> /srv/astrivo && cd /srv/astrivo
cp .env.example .env      # then edit as in step 1

# Apply the schema once (safe to re-run; tracked in _astrivo_migrations)
docker compose run --rm app pnpm db:migrate

docker compose up -d --build
docker compose logs -f app
```

The stack is now live on `http://<server-ip>:8080`. Add TLS with a host-level Caddy:

```caddyfile
# /etc/caddy/Caddyfile
astrivo.example.com {
    reverse_proxy 127.0.0.1:8080
}
```

```bash
sudo systemctl reload caddy
```

Then bind the container to localhost only and rebuild so the public URL is baked in:

```ini
# .env
APP_URL=https://astrivo.example.com
```

```yaml
ports:
  - '127.0.0.1:8080:8080'   # in docker-compose.yml
```

```bash
docker compose up -d --build
```

Updating: `git pull && docker compose up -d --build`. Restoring: `docker compose exec db pg_dump -U astrivo astrivo > backup.sql`.

---

## 3. Option B — Render (managed, no server to run)

1. **New → Postgres** in Render. Give it a name, pick the free plan, copy the **Internal Database
   URL** (use the External one only when connecting from your own machine).
2. **New → Web Service** → connect the repo. Name it (the name becomes
   `https://<name>.onrender.com`, so pick it before the first deploy).
3. Runtime **Docker**, root directory **empty** (the `Dockerfile` is at the repo root), and
   **1 GB RAM** or more — the container runs the web server, the gateway and Caddy.
4. Environment variables: `NODE_ENV=production`, `APP_URL=https://<name>.onrender.com`,
   `DATABASE_URL=<internal database URL>`, `AUTH_SECRET`, `INTERNAL_GATEWAY_SECRET`,
   `EMAIL_DEV_MODE=false`, `SMTP_URL`, `EMAIL_FROM`, and `LIVEKIT_*` if you want voice/video. Leave
   `NEXT_PUBLIC_REALTIME_URL` empty and do **not** set `PORT` — Caddy binds whatever port the
   platform provides.
5. **Create Web Service**, then once it is live open the **Shell** tab and run `pnpm db:migrate`
   (never `db:seed`).
6. Open the URL, sign up, send a message from two windows, then check `/status`.

Free instances sleep after inactivity, which drops sockets; use a paid instance for real use.

---

## 4. Option C — Fly.io

```bash
fly launch --no-deploy          # Dockerfile detected at the repo root
```

`fly.toml` must expose the proxy port:

```toml
[http_service]
  internal_port = 8080
  force_https = true

[[vm]]
  memory = '1gb'
```

```bash
fly postgres create && fly postgres attach <db-name>     # or use any managed Postgres
fly secrets set APP_URL=https://<app>.fly.dev \
  AUTH_SECRET=... INTERNAL_GATEWAY_SECRET=... \
  NEXT_PUBLIC_REALTIME_URL=https://<app>.fly.dev \
  SMTP_URL=... EMAIL_DEV_MODE=false
fly deploy
fly ssh console -C "pnpm db:migrate"
```

`NEXT_PUBLIC_REALTIME_URL` can stay unset — the browser connects to the app's own origin, so no build
argument is needed.

---

## 5. Verify the deployment

```bash
curl -i https://your-domain/api/v1/health/live          # app alive
curl -i https://your-domain/api/v1/health/ready         # app + database
curl -i https://your-domain/health/ready                # gateway + database
curl -s  "https://your-domain/socket.io/?EIO=4&transport=polling"   # Engine.IO handshake JSON
```

In a browser: sign in, open a Hub, send a message from two windows and confirm it appears in both
without the "Reconnecting" banner; confirm the status page reports the realtime gateway as reachable.

If sockets fail: check `APP_URL` matches the browser origin exactly, that both services share the
hostname, and that the browser has the `astrivo_session` cookie.

---

## 6. Operations

- **Backups:** automated PostgreSQL backups plus a tested restore. Messages exist only there.
- **Redis:** add `REDIS_URL` before running more than one gateway instance, otherwise sockets on
  different instances will not see each other's events.
- **Secrets:** rotate `AUTH_SECRET` / `INTERNAL_GATEWAY_SECRET` together on both services and revoke
  sessions afterwards.
- **Logs:** structured already; never log secrets, cookies or message bodies.
- **Migrations:** run `pnpm db:migrate` before starting a new release; it applies only new files.

## 7. Not supported without a code change

Splitting the web app and gateway onto different domains (for example Vercel + Render) needs
`domain: '.example.com'` and `sameSite: 'none'` on the session cookie in
`apps/web/src/lib/session.ts`, the gateway origin added to `REALTIME_ALLOWED_ORIGINS`, and matching
CORS. Until then, keep them on one hostname as described above.

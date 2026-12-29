# Astrivo — Complete Free Deployment Guide

This guide deploys Astrivo to the public internet for **$0** using free tiers:

| Piece | Service | Free plan | What it runs |
| --- | --- | --- | --- |
| Web app, HTTP API, realtime gateway, reverse proxy | **Render** Free Web Service (Docker) | $0 | Next.js + Socket.IO + Caddy in one container |
| Persistent database | **Neon** Free PostgreSQL | $0, no credit card | Users, Hubs, rooms, messages, sessions |
| Voice, video, screen share (optional) | **LiveKit Cloud** Build | $0 | WebRTC media |

No Redis is needed for this single-instance setup.

> **Checked:** 29 December 2026 against this repository and the current Render, Neon and
> LiveKit documentation. Free-tier limits change; re-check the provider pages before
> relying on them for anything important.

---

## 1. How the deployment works

Astrivo is **not** a static site and **cannot** run on Vercel alone. The Socket.IO realtime
gateway is a long-lived Node process, and it authenticates WebSocket connections with the
same host-only session cookie as the web app. The web app and gateway must therefore be
served from **one hostname**.

The repository already contains everything needed for that topology:

```text
Browser ── HTTPS ──► Render Free Web Service (one public port, $PORT)
                         │
                         ├── Caddy (reverse proxy)
                         │     ├── /socket.io/*  ──► Socket.IO gateway  127.0.0.1:4001
                         │     ├── /health/*     ──► Socket.IO gateway  127.0.0.1:4001
                         │     └── everything else ─► Next.js web/API  127.0.0.1:3000
                         │
                         ├── Next.js process ──► Neon PostgreSQL (TLS)
                         └── Socket.IO process ──► Neon PostgreSQL (TLS)

Browser ── WebRTC media (optional) ──► LiveKit Cloud
```

Relevant repository files:

| File | Purpose |
| --- | --- |
| `Dockerfile` | Builds the production image containing Node 22, Caddy, Next.js and the gateway |
| `deploy/Caddyfile` | Listens on `$PORT`, proxies `/socket.io/*` and `/health/*` to `:4001` |
| `deploy/start.sh` | Starts Caddy, the gateway and Next.js; exits if any process dies |
| `packages/database/src/migrate.ts` | Applies SQL migrations from `packages/database/migrations/` |
| `.env.example` | Local environment reference (never put real secrets in it) |

---

## 2. Free-tier reality check (read before starting)

Free deployment is excellent for a demo, portfolio, classroom project or small test group,
but it is **not** an always-on production service. Read these limitations first:

### Render Free Web Service

- **Compute:** 0.1 CPU and 512 MB RAM. The container runs three processes, so this is tight.
- **Sleeps when idle:** after 15 minutes without inbound HTTP requests or WebSocket
  messages, Render spins the service down. The next visit takes about **1 minute** to wake.
- **Open sockets drop** whenever the service sleeps, restarts or redeploys. Astrivo's client
  reconnects automatically, and messages are persisted in PostgreSQL, but live delivery is
  interrupted during sleep/redeploy.
- **750 free instance hours per workspace per month**, shared by free services. If exhausted,
  free web services are suspended until the next month.
- **Ephemeral filesystem:** anything saved inside the container is lost on restart. Astrivo
  keeps persistent data in PostgreSQL, so this is fine.
- **No Shell tab, no pre-deploy command and no persistent disk on Free.** Database migrations
  are therefore run from your own computer (Step 2). (Render's pre-deploy command is a paid
  feature.)
- **May restart at any time.** Free services also have no scaling beyond one instance.
- **Free Render PostgreSQL expires after 30 days.** That is why this guide uses Neon instead.

### Neon Free PostgreSQL

- **$0 forever, no credit card required.** This is a permanent free plan, not a trial.
- **1 GB PostgreSQL storage per project**, with 20 GB across all projects in the account.
- **100 compute-unit (CU) hours per project per month.** A small always-busy database can
  exhaust this; an idle demo generally will not.
- **Compute scales to zero after 5 minutes idle**, then resumes automatically on the next
  query. The first query after a pause can take a few hundred milliseconds; data is kept.
- **5 GB public network egress per project per month.**
- Limits suspend compute or block writes when reached; **data is not deleted** because of
  usage limits.

### LiveKit Cloud Build (optional media)

- **$0 Build plan**, but optional: without it, text chat, Hubs, invites and accounts all work.
- Includes **5,000 WebRTC participant minutes**, **100 concurrent participants** and
  **50 GB downstream data per month**, with a **hard cap** (no overage billing on Build).
- Quotas are shared across all free projects belonging to the same user and reset monthly.

### What this means in practice

- Good for: demonstrating Astrivo, testing realtime features, a low-traffic personal Hub.
- Not good for: a 24/7 public community with guaranteed uptime. For that, upgrade the Render
  service to a paid always-on instance (and likely the Neon plan), or use a VPS with the
  included `docker-compose.yml`.

---

## 3. Prerequisites

You need:

1. A **GitHub** (or GitLab/Bitbucket) account with this repository pushed to it.
2. A **Render** account: <https://dashboard.render.com/register> (free plan, no card needed).
3. A **Neon** account: <https://console.neon.tech/> (free plan, no card needed).
4. **Node.js 22 or newer** and **pnpm 12.16.1** on your computer for migrations and builds.
5. **Git** and a terminal.
6. Optional: a **LiveKit Cloud** account at <https://cloud.livekit.io/> for voice/video.

Verify your local tools:

```bash
node -v          # must print v22.x or newer
corepack enable
pnpm -v          # should print 12.16.1 (from packageManager in package.json)
git --version
```

Commands in this guide use bash syntax (macOS, Linux, WSL, Git Bash). PowerShell variants
are included wherever an inline environment variable is needed.

---

## 4. Step 0 — Upgrade Next.js (required security fix)

The repository currently pins `next@16.4.3`. A production build stops with:

```text
Error [SecurityFatalError]: Your version of Next.js is affected by a known security vulnerability.
```

This was verified locally. **Do this step before deploying**, or Render's `pnpm build` will
fail. Upgrading both `next` and `eslint-config-next` to `16.5.3` was tested successfully
with this codebase.

From the repository root:

```bash
corepack enable
pnpm install

# Use the current patched release. Check `npm view next version` for the newest version.
pnpm --filter @astrivo/web add next@16.5.3
pnpm --filter @astrivo/web add -D eslint-config-next@16.5.3

# Confirm the production build and checks pass.
pnpm --filter @astrivo/web build
pnpm typecheck
pnpm lint
pnpm test
```

If `npm view next version` shows something newer than `16.5.3`, use that same newer version
for both packages. Commit the updated `apps/web/package.json` and `pnpm-lock.yaml` and push
them to the branch you will deploy (normally `main`):

```bash
git checkout -b chore/upgrade-next
git add apps/web/package.json pnpm-lock.yaml
git commit -m "chore: upgrade Next.js to patched release"
git push -u origin chore/upgrade-next
```

Open a pull request and merge it into `main` (or push directly to `main` if you deploy from
there). Render builds from the branch you select, so the upgraded files must be on that
branch before Step 6.

> If your repository has already been upgraded to a patched Next.js release, skip the
> upgrade commands and only verify that `pnpm --filter @astrivo/web build` succeeds.

---

## 5. Step 1 — Create the Neon PostgreSQL database

1. Sign in at <https://console.neon.tech/> and create a **Free** project.
2. Use these settings:
   - **Project name:** `astrivo`
   - **PostgreSQL version:** 16 or newer (the current default is fine)
   - **Region:** choose the region closest to your Render region and users. For example,
     Render `Virginia` ↔ Neon `US East (N. Virginia)`, Render `Frankfurt` ↔ Neon
     `Europe (Frankfurt)`, Render `Singapore` ↔ Neon `Asia Pacific (Singapore)`.
3. After the project is created, open **Connect** (or **Connection Details**).
4. Select:
   - your project's `main` branch and primary database (usually `neondb`),
   - your database role (usually `neondb_owner`),
   - **Connection pooling: Off** / **Direct connection** for this single long-running
     container and for migrations. If the hostname contains `-pooler`, you copied the
     pooled URL; remove `-pooler` to get the direct hostname.
5. Copy the connection string and make sure it ends with `?sslmode=require`. If Neon added
   `&channel_binding=require`, remove that parameter so the string is in this form:

   ```text
   postgresql://USER:PASSWORD@ep-something.region.aws.neon.tech/neondb?sslmode=require
   ```

   If your password contains special characters, copy the URL exactly as Neon provides it
   rather than retyping it.

6. Store this URL safely as your **production `DATABASE_URL`**. Do not put it in `.env.example`,
   do not commit it, and do not paste it into chats or screenshots.

> **Why not Render's free PostgreSQL?** Render's free database expires 30 days after
> creation (with a 14-day grace period). Neon's free plan is permanent and does not require
> a card, so it avoids forced upgrades or data deletion after a month.

---

## 6. Step 2 — Create the database schema from your computer

Render Free has no Shell and no pre-deploy command, so apply migrations from your local
checkout against Neon. This creates all tables and indexes. It is safe to run more than
once: applied migrations are recorded in `_astrivo_migrations`.

From the repository root:

```bash
corepack enable
pnpm install
```

Run the migration with the Neon URL supplied **only for this command**.

**Git Bash / macOS / Linux / WSL:**

```bash
DATABASE_URL='postgresql://USER:PASSWORD@ep-something.region.aws.neon.tech/neondb?sslmode=require' pnpm db:migrate
```

**Windows PowerShell:**

```powershell
$env:DATABASE_URL = 'postgresql://USER:PASSWORD@ep-something.region.aws.neon.tech/neondb?sslmode=require'
pnpm db:migrate
Remove-Item Env:DATABASE_URL
```

**Windows Command Prompt (`cmd.exe`):**

```bat
set "DATABASE_URL=postgresql://USER:PASSWORD@ep-something.region.aws.neon.tech/neondb?sslmode=require"
pnpm db:migrate
set "DATABASE_URL="
```

Expected output on the first run:

```text
[migrate] applied 0000_sparkling_proemial_gods.sql
[migrate] up to date
```

Running it again prints `[migrate] up to date`.

Optional check in Neon's **SQL Editor**:

```sql
select id, applied_at from _astrivo_migrations;
```

You should see the migration row.

> **Never run these against the production database:**
> - `pnpm db:seed` — creates demo users/Hubs with a published demo password
> - `pnpm db:reset` — destroys data
>
> Create real accounts through the Astrivo sign-up page after deployment. You do not need
> `pnpm db:seed`.

---

## 7. Step 3 — Generate two application secrets

Generate two **different** random 32-byte secrets (64 hex characters each). You can run
this command twice:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Or print both labelled values:

```bash
node -e "console.log('AUTH_SECRET=' + require('crypto').randomBytes(32).toString('hex'))"
node -e "console.log('INTERNAL_GATEWAY_SECRET=' + require('crypto').randomBytes(32).toString('hex'))"
```

Keep them somewhere safe until you enter them in Render:

- `AUTH_SECRET` — secret pepper used for anonymising IP addresses in rate-limit/auth
  metadata. Do not reuse a public value or the placeholder from `.env.example`.
- `INTERNAL_GATEWAY_SECRET` — shared internal gateway secret (minimum 16 characters).
  Use a value different from `AUTH_SECRET`.

Never commit these values. `.env*` files are ignored by Git and excluded from the Docker
build context.

---

## 8. Step 4 — Optional: enable voice, video and screen sharing with LiveKit Cloud

Astrivo runs fully as a text/community app without media. To enable voice rooms, camera
video and screen sharing on a free tier:

1. Sign in at <https://cloud.livekit.io/> and create a project on the **Build** ($0) plan.
   Pick the region closest to your Render service and users.
2. Copy the project's:
   - **WebSocket URL**, for example `wss://your-project.livekit.cloud`
   - **API Key**
   - **API Secret**
3. Add these to the Render environment variables in Step 6:
   - `LIVEKIT_URL=wss://your-project.livekit.cloud`
   - `LIVEKIT_API_KEY=<api key>`
   - `LIVEKIT_API_SECRET=<api secret>`

If these are omitted, Astrivo deliberately reports that media is not configured (the media
token endpoint returns `503`) rather than pretending a call exists. The API secret stays on
the server; the browser only receives short-lived, permission-scoped LiveKit tokens.

Free Build limits (December 2026): 5,000 WebRTC participant minutes, 100 concurrent
participants and 50 GB downstream per month, with a hard cap. Check
<https://livekit.io/pricing> and the LiveKit Cloud usage page for your project's live
counters.

---

## 9. Step 5 — Push the deployable code to GitHub

Make sure everything Render needs is committed and pushed to the branch you will deploy
(`main` in this guide):

```bash
git status
git add .
git commit -m "chore: prepare Astrivo for deployment"   # only if you have uncommitted changes
git push origin main
```

Confirm the repository on GitHub contains:

- `Dockerfile`
- `deploy/Caddyfile`
- `deploy/start.sh`
- `package.json`, `pnpm-lock.yaml`, `pnpm-workspace.yaml`
- `apps/web/package.json` with the patched Next.js version from Step 0

Do **not** commit `.env`, `.env.local`, or any real secrets. `.dockerignore` already
excludes them from the Docker image.

---

## 10. Step 6 — Create the Render Free Web Service

1. Open <https://dashboard.render.com/> and click **New → Web Service**.
2. Choose **Git Provider**, connect GitHub/GitLab/Bitbucket if needed, and select your
   Astrivo repository.
3. Fill in the service form exactly as follows:

| Field | Value |
| --- | --- |
| **Name** | `astrivo` (must be unique; it becomes `https://astrivo.onrender.com`. If taken, choose another name and use that final URL everywhere below) |
| **Region** | Closest to your Neon region and users (e.g. Virginia, Frankfurt, Singapore, Oregon) |
| **Branch** | `main` (or the branch you deployed in Step 0) |
| **Language** | **Docker** |
| **Root Directory** | Leave blank (the `Dockerfile` is at the repo root) |
| **Dockerfile Path** | `./Dockerfile` (default) |
| **Docker Command** | Leave blank (uses `CMD ["/usr/local/bin/astrivo-start"]` from the Dockerfile) |
| **Instance Type** | **Free** (0.1 CPU / 512 MB) |

4. Under **Environment Variables**, add the following. Replace every placeholder with your
   real values.

| Variable | Value | Notes |
| --- | --- | --- |
| `APP_URL` | `https://astrivo.onrender.com` | **Required.** Exact public URL from the top of the page, `https://`, no trailing slash. If your service name differs, use its real URL. |
| `DATABASE_URL` | `postgresql://...neon.tech/neondb?sslmode=require` | **Required.** The Neon direct connection string from Step 1. |
| `AUTH_SECRET` | `<first 64-char secret>` | **Required.** From Step 3. |
| `INTERNAL_GATEWAY_SECRET` | `<second 64-char secret>` | **Required.** Different from `AUTH_SECRET`. |
| `LIVEKIT_URL` | `wss://<project>.livekit.cloud` | Optional. Only for voice/video/screen share. |
| `LIVEKIT_API_KEY` | `<key>` | Optional. Required if `LIVEKIT_URL` is set. |
| `LIVEKIT_API_SECRET` | `<secret>` | Optional. Required if `LIVEKIT_URL` is set. |
| `SESSION_COOKIE_NAME` | `astrivo_session` | Optional. Default is already `astrivo_session`. |
| `SESSION_TTL_DAYS` | `30` | Optional. Default is 30 days. |

   Bulk-paste template (edit before pasting, if your Render form supports bulk entry):

   ```dotenv
   APP_URL=https://astrivo.onrender.com
   DATABASE_URL=postgresql://USER:PASSWORD@ep-something.region.aws.neon.tech/neondb?sslmode=require
   AUTH_SECRET=replace-with-first-secret
   INTERNAL_GATEWAY_SECRET=replace-with-second-secret
   ```

   **Leave these unset / empty on Render:**

   - `PORT` — Render sets it (default `10000`); Caddy binds `$PORT`. Do not hard-code it.
   - `REALTIME_SERVER_PORT` — keep the default `4001`; `Caddyfile` proxies to `127.0.0.1:4001`.
   - `NODE_ENV` — the Docker image sets `NODE_ENV=production` after the build. Do not add
     it as a build-time variable.
   - `NEXT_PUBLIC_REALTIME_URL` — leave empty/unset. In this single-host setup the browser
     connects to the page's own origin and Caddy proxies `/socket.io` to the gateway.
   - `REALTIME_ALLOWED_ORIGINS` — not needed when the app is served from `APP_URL`.
   - `REDIS_URL` — optional only for multiple gateway instances; this deployment runs one.
   - Any SMTP/email variables — Astrivo does not send email and sign-up needs no email
     verification.

   > Do not put secrets in `NEXT_PUBLIC_*` variables. They are embedded in the browser
   > bundle. The Dockerfile only declares `NEXT_PUBLIC_REALTIME_URL` as a build argument,
   > and this guide keeps it empty.

5. Expand **Advanced** and set:
   - **Health Check Path:** `/api/v1/health/ready`
   - **Auto-Deploy:** `On Commit` is fine (default). This path returns HTTP 200 only when
     Next.js is running and Neon responds; Render uses it to judge deployment health.
   - Do not attach a disk, do not add a Docker command, and do not look for a pre-deploy
     command (not available on Free).

6. Click **Deploy Web Service** (or **Create Web Service**). Render clones the repository
   and runs `docker build`, which executes `pnpm install --frozen-lockfile` and
   `pnpm build`, then starts Caddy, the gateway and Next.js.
7. Watch the **Logs** tab. The first build and deploy can take several minutes. A successful
   boot shows Caddy listening on the Render `PORT`, the realtime process listening on 4001,
   and Next.js on 3000. On later visits, a sleeping Free instance shows a Render loading
   page for roughly a minute before the app responds.

---

## 11. Step 7 — Verify the deployment

### 11.1 Health checks

In a terminal, set your service URL and run:

```bash
SERVICE_URL="https://astrivo.onrender.com"   # replace with your actual URL

curl -i "$SERVICE_URL/api/v1/health/live"
curl -i "$SERVICE_URL/api/v1/health/ready"
curl -i "$SERVICE_URL/health/live"
curl -i "$SERVICE_URL/health/ready"
curl -s "$SERVICE_URL/socket.io/?EIO=4&transport=polling"
```

Expected results:

| Request | Expected |
| --- | --- |
| `GET /api/v1/health/live` | HTTP `200`, JSON like `{"status":"ok","service":"astrivo-web",...}` |
| `GET /api/v1/health/ready` | HTTP `200`, JSON like `{"status":"ready","database":"ok","media":"configured"}` (or `"not_configured"` without LiveKit env vars) |
| `GET /health/live` | HTTP `200`, JSON like `{"status":"ok","service":"astrivo-realtime"}` |
| `GET /health/ready` | HTTP `200`, JSON like `{"status":"ready","database":"ok"}` |
| `GET /socket.io/?EIO=4&transport=polling` | An Engine.IO handshake starting with `0{"sid":"...","upgrades":["websocket"],...}` |

The Socket.IO handshake only proves Caddy is proxying to the gateway. Authentication is
checked when a real browser connects with the session cookie.

On Windows, `curl.exe` is available in recent Windows 10/11 builds; in PowerShell set
`$SERVICE_URL = "https://astrivo.onrender.com"` first and use `curl.exe -i "$SERVICE_URL/..."`.

### 11.2 Browser end-to-end check

1. Open `https://astrivo.onrender.com` (allow up to ~1 minute if the Free service was
   asleep).
2. **Sign up** with a new account. Passwords must be at least 10 characters. No email
   verification is required.
3. Create a **Hub**, create a **text room**, and send a message.
4. Refresh the page. The message should still be there — it was saved in Neon.
5. Open a private/incognito window, create or sign in with a **second account**, and join
   the same Hub using an invite link (Hub → **Invites**). Alternatively, use two different
   accounts/browsers so you verify real broadcast delivery, not just local state.
6. Send a message from one window. It should appear in the other window without refreshing,
   and the connection status should be online (no persistent “Reconnecting” banner).
7. If LiveKit is configured, create/join a voice room from both windows and test audio,
   camera and screen share. If not configured, the media page should say so honestly.
8. Open browser DevTools → **Application → Cookies** and confirm `astrivo_session` exists
   for your Render host with **HttpOnly**, **Secure**, **SameSite=Lax**.

If these checks pass, Astrivo is deployed and working.

---

## 12. Step 8 — Updates, migrations and custom domains

### Updating the app

- Push to the deployed branch (`main`). Render automatically rebuilds and redeploys.
- Redeploys drop active WebSockets; browsers reconnect and refetch missed messages.
- **New database migration files** live in `packages/database/migrations/`. Because Render
  Free has no Shell or pre-deploy migration step, run them from your computer **before**
  deploying the code that needs them (migrations are additive):

  ```bash
  DATABASE_URL='postgresql://...neon.tech/neondb?sslmode=require' pnpm db:migrate
  ```

  Then push/trigger the Render deploy.
- After changing environment variables in Render, save them and trigger
  **Manual Deploy → Deploy latest commit** (or restart the service) so the new values take
  effect. If you ever set `NEXT_PUBLIC_REALTIME_URL`, it is baked in at build time and
  requires a rebuild.

### Custom domain (optional)

Render Free supports custom domains with managed TLS:

1. In Render → your service → **Settings → Custom Domains**, add your domain and follow the
   exact DNS record Render shows (for example a CNAME to `astrivo.onrender.com`).
2. Wait for the certificate/domain to become verified.
3. Change `APP_URL` in Render to `https://your-domain.com` (no trailing slash) and redeploy.
   `APP_URL` controls cookie/origin validation and allowed Socket.IO origins.
4. Sign in again on the new domain: the session cookie is host-only and does not transfer
   from the `onrender.com` hostname.

### Rollback and backups

- Render keeps deploy history; use **Deploys → Rollback** to return to an earlier build.
  Rollback does **not** undo database migrations.
- Neon keeps a short history window (6 hours on Free) and one manual snapshot. Take a Neon
  snapshot before risky schema changes or upgrades. For production use, move to a paid Neon
  plan with longer history and backups.
- Never repair production data with `pnpm db:reset` or `pnpm db:seed`.

---

## 13. Troubleshooting

| Symptom | Likely cause | Fix |
| --- | --- | --- |
| Build fails with `SecurityFatalError: Your version of Next.js is affected by a known security vulnerability` | Still on `next@16.4.3` | Complete Step 0; push the upgraded `package.json` and lockfile to the deployed branch, then redeploy. |
| Build fails with out-of-memory / killed / `JavaScript heap out of memory` | Render Free runtime is only 512 MB and the build is heavy | First retry **Manual Deploy → Clear build cache & deploy**. If it still fails, either use a paid Render instance for the build or build the image on your computer and deploy it as an Existing Image (see 13.1). |
| Container exits on start with `/usr/local/bin/astrivo-start: not found` | Local Docker build on Windows copied `deploy/start.sh` with CRLF line endings | Run `sed -i 's/\r$//' deploy/start.sh` in Git Bash/WSL, then rebuild the image. Render's Linux checkout uses LF automatically. |
| Deploy never becomes healthy; `/api/v1/health/ready` returns `503` or `database: unavailable` | Wrong `DATABASE_URL`, Neon project unavailable, or `sslmode`/pooler issue | Use the direct (non-pooler) Neon URL with `?sslmode=require`; verify the host has no `-pooler`; test it locally with `psql "$DATABASE_URL" -c 'select 1'` or rerun Step 2. |
| App loads but pages show database errors | Schema was never migrated | Run Step 2 against the exact production `DATABASE_URL`. Confirm `_astrivo_migrations` exists in Neon. |
| Sign-up, sign-in, or any save fails with **“This request came from an unexpected origin.”** (HTTP 403 `FORBIDDEN`) | The browser's `Origin` does not match `APP_URL` — usually a different Render URL, a custom domain not yet set as `APP_URL`, `http://` vs `https://`, or `www` vs non-`www` | Set `APP_URL` to the exact origin shown in the browser address bar (for example `https://astrivo-xxxx.onrender.com`, including `https://`, no trailing slash, no path). Leave `NEXT_PUBLIC_REALTIME_URL` empty. Save and trigger **Manual Deploy → Deploy latest commit**, then reload the page from that exact URL. |
| Health checks pass but chat shows “Reconnecting” / sockets fail with `UNAUTHENTICATED` | `APP_URL` does not exactly match the browser origin, cookie missing, or service asleep | Set `APP_URL` to the exact `https://...` URL (no trailing slash, no `http://`), redeploy, reload, and confirm the `astrivo_session` cookie is present. Do not split the web app and gateway across different hosts. |
| First visit after a while takes ~1 minute | Render Free spun down after 15 minutes of inactivity | Expected on Free. Upgrade to a paid always-on instance if this is not acceptable. |
| Live signals stop after about 15 minutes of no chat activity | Free instance went to sleep | Expected; messages are persisted and reconnect catch-up fetches missed history. Any new HTTP request or WebSocket message wakes the service. |
| Voice/video shows “not configured” and `/api/v1/health/ready` reports `media: not_configured` | LiveKit env vars missing or incomplete | Set all three of `LIVEKIT_URL` (starts with `wss://`), `LIVEKIT_API_KEY`, `LIVEKIT_API_SECRET`, then redeploy. |
| Voice/video worked, now new joins fail | LiveKit Build monthly hard cap reached | Check LiveKit Cloud **Usage and limits**; wait for the monthly reset or upgrade the plan. |
| No Shell tab in Render | Free services do not have Shell access | Run migrations and maintenance from your local checkout as shown in Step 2. |
| Env var change didn’t apply | Render needs a redeploy for changes | Save variables, then **Manual Deploy → Deploy latest commit** or restart. |
| Render suspends the service mid-month | Exhausted 750 free instance hours, bandwidth or build minutes | Wait for the monthly reset, delete unused free services, or upgrade the workspace/service. |

### 13.1 Fallback if Render Free cannot build the image

If Render's build environment runs out of memory on the Free plan, build the Docker image
locally and let Render pull it (still usable on the Render Free web service). Requires
Docker Desktop/Engine on your computer and a free Docker Hub account:

```bash
# From the repository root, with NEXT_PUBLIC_REALTIME_URL left empty for single-host mode.

# Windows only (Git Bash/WSL): remove CRLF line endings from the start script,
# otherwise the container exits with "/usr/local/bin/astrivo-start: not found".
sed -i 's/\r$//' deploy/start.sh

docker build --build-arg NEXT_PUBLIC_REALTIME_URL= -t <dockerhub-user>/astrivo:latest .
docker login
docker push <dockerhub-user>/astrivo:latest
```

Then in Render: **New → Web Service → Existing Image**, enter
`docker.io/<dockerhub-user>/astrivo:latest`, choose **Free**, add the same environment
variables and health check path, and deploy. Future updates require rebuilding/pushing the
image and using **Manual Deploy**. Do not bake secrets into the image; this Dockerfile only
receives the public `NEXT_PUBLIC_REALTIME_URL` build argument.

---

## 14. Alternatives and cost notes

- **Vercel alone cannot host Astrivo.** It does not run a long-lived Socket.IO gateway, and
  the gateway requires the same hostname as the web app for the session cookie.
- **Fly.io:** has a Free plan, but the long-term allowance is $5 of usage per month only
  after adding a credit card, and one Managed Postgres Developer cluster costs $4/month of
  that credit. Going over moves the organization to the Developer plan and bills the whole
  month at standard rates. Check current terms before using it as a "free" option.
- **Railway Free:** as of December 2026 Railway also has a permanent $0 plan with $5/month
  of usage credit, 1 project, up to 3 services, 1 vCPU / 0.5 GB RAM per service, and no
  custom domains on Free. Its container services sleep after 5–10 minutes without outbound
  traffic (a held WebSocket can keep one awake). You could run the same `Dockerfile` on
  Railway and use Neon for PostgreSQL; the steps above are written specifically for Render.
- **Koyeb:** as of December 2026 its pricing page lists paid Pro/Scale plans, not a
  permanent free tier.
- **Self-hosted VPS with Docker Compose:** use the repository's `Dockerfile` and
  `docker-compose.yml` for full control (2 GB RAM recommended). A VPS is paid, but avoids
  free-tier sleep and gives you backups/domain control.
- **Upgrading later:** on Render, a paid instance removes sleep/CPU limits and adds Shell
  and pre-deploy commands; on Neon, a paid plan removes the 100 CU-hour cap and adds longer
  recovery history. Media can stay on LiveKit Build until its free caps are too small.

---

## 15. Security checklist before sharing your URL

- [ ] `.env`, `.env.local` and real credentials are **not** committed or pasted into docs.
- [ ] `AUTH_SECRET` and `INTERNAL_GATEWAY_SECRET` are random, different, and stored only in
      Render's environment settings (and your password manager).
- [ ] `APP_URL` is the exact HTTPS URL of the deployment.
- [ ] You ran `pnpm db:migrate`, **not** `db:seed` or `db:reset`, against production.
- [ ] Health endpoints and the two-browser realtime test passed.
- [ ] You understand this is a free/demo deployment: it sleeps when idle and is not
      guaranteed always-on.

---

## 16. Quick reference

**Production environment variables (Render only):**

```dotenv
APP_URL=https://astrivo.onrender.com
DATABASE_URL=postgresql://USER:PASSWORD@ep-something.region.aws.neon.tech/neondb?sslmode=require
AUTH_SECRET=<64-char random hex secret>
INTERNAL_GATEWAY_SECRET=<different 64-char random hex secret>

# Optional — voice/video/screen share
LIVEKIT_URL=wss://your-project.livekit.cloud
LIVEKIT_API_KEY=<livekit api key>
LIVEKIT_API_SECRET=<livekit api secret>
```

**Render settings:**

- Language: `Docker`; Root Directory: blank; Dockerfile Path: `./Dockerfile`
- Instance Type: `Free`; Docker Command: blank
- Health Check Path: `/api/v1/health/ready`
- Leave `PORT`, `NEXT_PUBLIC_REALTIME_URL`, `REALTIME_ALLOWED_ORIGINS`, `REDIS_URL` unset

**Deployment checklist:**

- [ ] Next.js upgraded from vulnerable `16.4.3` to `16.5.3` or newer and build passes
- [ ] Neon Free project created; direct connection URL copied
- [ ] `pnpm db:migrate` run against Neon (not seed/reset)
- [ ] Two secrets generated
- [ ] Code pushed to GitHub
- [ ] Render Free Docker Web Service deployed with env vars + health check
- [ ] `/api/v1/health/ready` and `/health/ready` return 200
- [ ] Two-browser sign-up, Hub, message persistence and live delivery verified

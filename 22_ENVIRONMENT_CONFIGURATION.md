# 22 — Environment variables, secret handling and local operation

## Purpose
Provide an implementation guide for creating a working `.env.example`. Do not populate real secrets in Markdown or commit `.env.local`.

## Proposed environment schema
**The following names are illustrative; align them to actual library/hosting requirements and document deviations.**

| Variable | Required | Example form / purpose | Secret? |
|---|---|---|---|
| `NODE_ENV` | yes | `development` | no |
| `APP_URL` | yes | `http://localhost:3000` | no |
| `DATABASE_URL` | yes | `postgresql://astrivo:local_only@localhost:5432/astrivo` | yes outside isolated dev |
| `REDIS_URL` | yes | `redis://localhost:6379` | yes if authenticated |
| `AUTH_SECRET` | yes | `replace-with-generated-secret` | **yes** |
| `AUTH_TRUST_HOST` | context | provider-supported setting | no |
| `REALTIME_SERVER_PORT` | yes | `4001` | no |
| `NEXT_PUBLIC_REALTIME_URL` | yes | `http://localhost:4001` | public |
| `LIVEKIT_URL` | media | `ws://localhost:7880` or secure managed URL | no |
| `LIVEKIT_API_KEY` | media | `replace-with-dev-key` | **yes** |
| `LIVEKIT_API_SECRET` | media | `replace-with-generated-secret` | **yes** |
| `S3_ENDPOINT` | uploads | local emulator/production endpoint | no |
| `S3_BUCKET` | uploads | `astrivo-private` | no |
| `S3_ACCESS_KEY_ID` | uploads | dev/test-only credentials | **yes** |
| `S3_SECRET_ACCESS_KEY` | uploads | dev/test-only credentials | **yes** |
| `EMAIL_FROM` | emails | `noreply@your-domain.example` | no |
| `EMAIL_API_KEY` | production email | provider-issued credential | **yes** |
| `FEATURE_DM` | optional | `false` during rollout | no |
| `FEATURE_UPLOADS` | optional | `false` until storage configured | no |
| `FEATURE_ORBITS` | optional | `false` | no |
| `FEATURE_NOVA` | optional | `false` | no |
| `SENTRY_DSN` | optional | monitoring endpoint | sensitive handling |

## Rules
- **Must** use separate production/staging/test keys and databases.
- **Must** keep secrets server-side; only intentionally public URLs/config receive `NEXT_PUBLIC_` prefix.
- **Must** document how to generate local secrets rather than shipping reusable production-like keys.
- **Must** use safe local mail capture or explicit dev-email workflow for verification testing; no fake verified accounts in production.
- **Must** fail clearly when media provider is not configured; do not spoof a successful voice connection.
- **Must** provide setup docs/compose for PostgreSQL and Redis without requiring paid providers; local LiveKit recommended for full media dev testing.
- **Must** validate configuration on service startup with descriptive errors that do not echo secrets.
- **Must** support rotation/revocation of leaked keys and sessions.

## Local developer verification
- `pnpm install` uses a single committed lockfile.
- `docker compose up -d` brings up documented dependencies.
- `pnpm db:migrate` applies schema.
- `pnpm db:seed` creates safe sample accounts only in dev/test.
- `pnpm dev` runs web + gateway + workers (or documented separate commands).
- Two browser contexts can exercise chat; media requires working LiveKit dev environment.

## Troubleshooting
| Symptom | Check |
|---|---|
| Database auth errors | Postgres container credentials and `DATABASE_URL` |
| Messages only show locally | Socket URL, session handshake, DB write/ack, Redis/outbox |
| Voice token denied | Hub role/room permission, token issuer, API secret |
| Camera unavailable | Browser HTTPS/localhost, user permission, device availability |
| Upload stuck | Object store credentials, signed URL, scanning callback |
| Auth redirect loop | `APP_URL`/trusted host, cookies, provider callback config |

Agent must create `.env.example` from this schema during implementation, use generated/local secrets where safe and never place real credentials into committed files.

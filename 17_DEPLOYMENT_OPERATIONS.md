# 17 — Environments, deployment, monitoring and backup

## Environments
- `development`: local Next.js + gateway + PostgreSQL + Redis + local LiveKit or managed dev project + local object storage emulator if implemented.
- `test`: isolated services, deterministic fixtures, no real-user data.
- `staging`: production-like infrastructure, separate keys and database.
- `production`: HTTPS/WSS, managed credentials, backups, monitoring, on-call plan.

## Local bootstrap requirements
1. Read root `README.md`, install correct Node LTS + pnpm version specified in `package.json`.
2. Copy `.env.example` to `.env.local` or documented workspace-specific envs; never commit secrets.
3. Start docker compose services for PostgreSQL, Redis and (if selected) local S3 emulator / local LiveKit.
4. Run database migrations and dev seeding.
5. Start web, gateway and worker processes via documented command.
6. Open app, register development account using real dev flow and test a two-browser chat.
7. Configure a **separate** LiveKit dev key/server for voice. If absent, media UI must state explicitly that voice service is not configured, without fake call success.

## Deployment topology
- Web: managed Next.js deployment or Node containers.
- Realtime: long-lived Node service with load balancer sticky-session policy if gateway transport/adapter requires it; Redis adapter when scaling.
- PostgreSQL: managed with backups, encryption, bounded connections.
- Redis: managed with memory/eviction appropriate for queues/presence.
- LiveKit: managed initially or intentionally operated SFU; do not assume serverless edge runtime can host it.
- Worker: isolated scalable background service.
- Storage: private S3-compatible bucket + scoped signed access.
- Observability: traces, logs, errors and media-quality dashboards.

## Configuration and release safety
- Must separate secrets by environment, configure CSP/security headers and secrets rotation.
- Must use safe database migrations, staged deployments, rollback plan and feature flags for incomplete paths.
- Must prohibit production seed, destructive reset and verbose sensitive logging.
- Should health check gateway, API, DB dependencies and workers separately.
- Must not leak hidden operational URLs or secret values in public status pages.

## Operational metrics
- API: requests/sec, latency, auth errors, forbidden events, rate limits.
- Messaging: send acknowledged, persistence failures, outbox backlog, p95 fan-out latency, reconnect/catch-up success.
- Socket: active clients, subscriptions, memory, disconnect reasons, room fan-out.
- Media: sessions, connected participants, publish failures, packet loss, connection quality, media provider errors.
- Data: DB connection utilization, slow queries, storage bytes, backup age, restore verification.
- Workers: queue depth, retry rates, dead-letter events.

## Service objectives (draft)
Define measured SLOs after beta traffic is available. Focus on message durability and core availability. Do not make contractual uptime promises without operational evidence. Define RPO/RTO after confirming business impact and backup frequency.

## Incident runbooks
1. **Messages not sending:** check database health, ack failures, outbox backlog, socket gateway and auth scope; never falsify sent indicator.
2. **Voice outage:** display degraded state; diagnose media provider, network permissions and token issue separately.
3. **Database outage:** fail closed for writes and private authorization, retain local drafts, restore from backups if needed.
4. **Credential leak:** rotate keys, invalidate relevant sessions/tokens, audit exposures and notify appropriate parties.
5. **Permission breach:** revoke offending access, preserve minimal audit evidence, investigate cross-Hub exposure, fix tests and deployment.
6. **High spam:** tighten rate limits, suspend abusive accounts based on policy and protect onboarding.

## Cost model
Track web/compute, Postgres, Redis, media participant-minutes and outbound bandwidth, object storage/egress, email, monitoring and optional AI separately. Biggest variable costs are often **live media bandwidth and active participants**, not marketing page traffic. Set quotas and alerts before expanding free usage.

## Launch readiness checklist
- [ ] HTTPS/WSS, verified domain, secure cookies and configuration.
- [ ] Migrations and staged restore tested.
- [ ] Access control and rate-limit suite passes.
- [ ] No secrets or private messages in logs.
- [ ] Voice/video device tests completed where credentials allow.
- [ ] Production support, privacy, moderation and incident procedures documented.
- [ ] Alerts and rollback path verified.

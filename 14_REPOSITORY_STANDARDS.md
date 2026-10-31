# 14 — Repository structure and engineering conventions

## Recommended monorepo
```text
astrivo/
├── apps/
│   ├── web/                   # Next.js App Router
│   │   └── src/{app,components,features,hooks,lib,styles}
│   ├── realtime/              # Authenticated Socket.IO gateway
│   └── worker/                # Queue consumers / email / notification jobs
├── packages/
│   ├── database/              # Drizzle schema, migrations and seed
│   ├── auth/                  # Session adapters and shared policy
│   ├── contracts/             # API/event Zod schemas and TS types
│   ├── permissions/           # Centralized policy engine
│   ├── design-tokens/         # Semantic CSS variables / Tailwind config
│   ├── ui/                    # Accessible reusable UI components
│   ├── observability/         # Logging, tracing, metric helpers
│   └── config/                # Shared TS/ESLint/tooling configuration
├── infrastructure/
│   ├── docker-compose.yml
│   └── deploy/
├── tests/{unit,integration,e2e,load,accessibility}/
├── docs/                      # Generated technical notes, ADRs (optional)
├── AGENTS.md                  # Root instructions
├── 01_PRODUCT_VISION.md ... 24_DEMO_DATA.md
├── README.md
├── package.json
├── pnpm-workspace.yaml
├── .env.example
└── .gitignore
```

If a repository already exists with an alternative sensible structure, adapt rather than destroy working code. All root spec Markdown files should remain readable at root.

## TypeScript and lint
- **Must** enable strict TypeScript, predictable import aliases and lint/format rules.
- **Must** avoid pervasive `any`, unchecked type assertions and unvalidated server JSON.
- **Must** use shared runtime schemas across API and socket boundaries; TypeScript types alone are not validation.
- **Must** document public interfaces; centralize domain services rather than duplicating business logic in UI handlers.
- **Should** keep UI components small, composed and testable; avoid nested page components with business queries.

## Layer boundaries
- UI components: presentation and local interactions; never direct database access.
- Feature hooks: state and API integration; may use Query/Zustand appropriately.
- App endpoints: authentication, authorization, validation, service invocation, response handling.
- Domain services: transaction-safe operations and business rules.
- Data repositories: database queries with scoping and pagination.
- Realtime gateway: authenticated subscriptions, commands and fan-out; uses same domain services for message mutations.
- Media grant service: verifies room permission independently from UI state.

## Code naming
- Files: kebab-case for non-component modules, PascalCase for React component files when consistent with repository convention.
- Database: snake_case table/column names.
- Event names: namespaced `domain:action`; shared typed payload definitions.
- Env vars: `SCREAMING_SNAKE_CASE`; public variables explicitly prefixed and never contain secrets.
- Route segments: readable lowercase; avoid renaming canonical routes without migration.

## React/Next.js conventions
- Prefer Server Components for initial server data and private auth gates; Client Components only where interactivity is needed.
- Avoid server/client boundary leakage of secrets or unserializable sensitive values.
- Preserve local chat draft and global voice context across nested routes with stable layout ownership.
- Fetch paginated message history and virtualize large lists; do not mount all messages.
- Use proper loading/error boundaries with useful recovery paths.

## Logging and errors
- Errors should use a stable code and safe message plus request correlation ID.
- Log structured, redacted metadata; no user message bodies, OAuth credentials, LiveKit tokens or presigned URL secrets.
- Use centralized error mapping; no blanket catch returning success.

## Database and release hygiene
- Commit migrations; never manually modify production schema without migration/versioned plan.
- Use feature flags for unfinished product areas; do not mask missing backend behind fake data.
- Keep `package.json` scripts consistent: `dev`, `build`, `typecheck`, `lint`, `test`, `test:e2e`, `db:migrate`, `db:seed`, `format:check`.
- Depend on a single lockfile; do not mix npm/yarn/pnpm installs.

## Review checklist
- [ ] No browser-side secret or database credential.
- [ ] Server authorization applied at resource level.
- [ ] Error/loading/reconnect handled.
- [ ] A11y states and semantic tokens implemented.
- [ ] Tests for new behavior and regression.
- [ ] Schema/API/event migration evaluated.
- [ ] Environment and feature flags documented.

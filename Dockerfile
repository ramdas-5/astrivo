# Astrivo production image.
#
# Runs three processes in one container:
#   - Caddy on $PORT (default 8080): the only public entrypoint
#   - Next.js web on 3000
#   - Socket.IO realtime gateway on 4001
#
# Why one container: the realtime gateway authenticates sockets with the
# session cookie, which is host-only and SameSite=Lax. Web and gateway must
# therefore share a hostname, so /socket.io is reverse-proxied on the same port.

FROM node:22-alpine

RUN apk add --no-cache caddy libc6-compat
RUN corepack enable

WORKDIR /app

# Install before copying sources so dependency changes bust the cache less often.
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/web/package.json apps/web/package.json
COPY apps/realtime/package.json apps/realtime/package.json
COPY packages/contracts/package.json packages/contracts/package.json
COPY packages/core/package.json packages/core/package.json
COPY packages/database/package.json packages/database/package.json
COPY packages/permissions/package.json packages/permissions/package.json
COPY packages/security/package.json packages/security/package.json
RUN pnpm install --frozen-lockfile

COPY . .

# NEXT_PUBLIC_* values are inlined into the browser bundle at build time.
ARG NEXT_PUBLIC_REALTIME_URL
ENV NEXT_PUBLIC_REALTIME_URL=$NEXT_PUBLIC_REALTIME_URL

RUN pnpm build

COPY deploy/Caddyfile /etc/caddy/Caddyfile
COPY deploy/start.sh /usr/local/bin/astrivo-start
RUN chmod +x /usr/local/bin/astrivo-start

ENV NODE_ENV=production
ENV PORT=8080
EXPOSE 8080

CMD ["/usr/local/bin/astrivo-start"]

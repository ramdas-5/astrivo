#!/bin/sh
set -eu

caddy run --config /etc/caddy/Caddyfile --adapter caddyfile &
CADDY_PID=$!

pnpm --filter @astrivo/realtime start &
GATEWAY_PID=$!

pnpm --filter @astrivo/web start &
WEB_PID=$!

shutdown() {
	kill "$CADDY_PID" "$GATEWAY_PID" "$WEB_PID" 2>/dev/null || true
	wait 2>/dev/null || true
	exit 0
}
trap shutdown INT TERM

# If any process dies, exit so the platform restarts the container instead of
# serving a half-broken stack. (`wait -n` is not available in BusyBox ash, so
# poll instead of relying on shell-specific behaviour.)
while kill -0 "$CADDY_PID" 2>/dev/null && kill -0 "$GATEWAY_PID" 2>/dev/null && \
	kill -0 "$WEB_PID" 2>/dev/null; do
	sleep 2
done
shutdown

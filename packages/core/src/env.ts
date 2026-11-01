export interface FeatureFlags {
  discovery: boolean;
  dm: boolean;
  uploads: boolean;
  push: boolean;
  ai: boolean;
  orbits: boolean;
  spaces: boolean;
  paidPlans: boolean;
}

const flag = (value: string | undefined, fallback: boolean): boolean => {
  if (value === undefined || value === "") return fallback;
  return value === "true" || value === "1";
};

export function featureFlags(): FeatureFlags {
  return {
    discovery: flag(process.env.FEATURE_DISCOVERY, true),
    dm: flag(process.env.FEATURE_DM, true),
    uploads: flag(process.env.FEATURE_UPLOADS, false),
    push: flag(process.env.FEATURE_PUSH, false),
    ai: flag(process.env.FEATURE_AI, false),
    orbits: flag(process.env.FEATURE_ORBITS, false),
    spaces: flag(process.env.FEATURE_SPACES, false),
    paidPlans: flag(process.env.FEATURE_PAID_PLANS, false),
  };
}

export function isProduction(): boolean {
  return process.env.NODE_ENV === "production";
}

/** Development-only helpers (dev email outbox, testing shortcuts) never run in production. */
export function isDevEmailMode(): boolean {
  return !isProduction() && process.env.EMAIL_DEV_MODE !== "false";
}

export function appUrl(): string {
  return (process.env.APP_URL ?? "http://localhost:3000").replace(/\/$/, "");
}

export function sessionCookieName(): string {
  return process.env.SESSION_COOKIE_NAME ?? "astrivo_session";
}

export function sessionTtlDays(): number {
  const parsed = Number(process.env.SESSION_TTL_DAYS ?? 30);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 30;
}

export function authPepper(): string {
  return process.env.AUTH_SECRET ?? "insecure-development-secret-change-me";
}

export function realtimeUrl(): string {
  // Inside the deployed container the gateway listens on localhost:4001, so an
  // unset/blank public URL correctly resolves to the co-located gateway.
  return (
    process.env.NEXT_PUBLIC_REALTIME_URL?.trim() || "http://localhost:4001"
  ).replace(/\/$/, "");
}

export function internalGatewaySecret(): string | null {
  const secret = process.env.INTERNAL_GATEWAY_SECRET?.trim();
  return secret && secret.length >= 16 ? secret : null;
}

export interface MediaConfig {
  url: string;
  apiKey: string;
  apiSecret: string;
}

export function livekitConfig(): MediaConfig | null {
  const url = process.env.LIVEKIT_URL?.trim();
  const apiKey = process.env.LIVEKIT_API_KEY?.trim();
  const apiSecret = process.env.LIVEKIT_API_SECRET?.trim();
  if (!url || !apiKey || !apiSecret) return null;
  return { url, apiKey, apiSecret };
}

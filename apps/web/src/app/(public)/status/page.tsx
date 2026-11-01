import { Activity, Database, Radio, Video } from "lucide-react";
import { livekitConfig } from "@astrivo/core";
import { getPool } from "@astrivo/database";
import { Badge } from "@/components/ui/badge";

export const metadata = { title: "Status" };
export const dynamic = "force-dynamic";

interface Check {
  name: string;
  detail: string;
  state: "operational" | "degraded" | "unconfigured";
  icon: typeof Activity;
}

async function databaseCheck(): Promise<Check> {
  try {
    await getPool().query("select 1");
    return {
      name: "Database",
      detail: "PostgreSQL accepted a health query.",
      state: "operational",
      icon: Database,
    };
  } catch {
    return {
      name: "Database",
      detail: "PostgreSQL did not answer the health query.",
      state: "degraded",
      icon: Database,
    };
  }
}

async function realtimeCheck(): Promise<Check> {
  const base = (
    process.env.NEXT_PUBLIC_REALTIME_URL?.trim() || "http://localhost:4001"
  ).replace(/\/$/, "");
  try {
    const response = await fetch(`${base}/health/ready`, {
      cache: "no-store",
      signal: AbortSignal.timeout(2500),
    });
    const body = (await response.json().catch(() => null)) as {
      database?: string;
    } | null;
    if (response.ok && body?.database === "ok") {
      return {
        name: "Realtime gateway",
        detail: "Socket gateway and its database connection are ready.",
        state: "operational",
        icon: Radio,
      };
    }
    return {
      name: "Realtime gateway",
      detail: "The gateway answered with a degraded state.",
      state: "degraded",
      icon: Radio,
    };
  } catch {
    return {
      name: "Realtime gateway",
      detail: "The gateway could not be reached from this web server.",
      state: "degraded",
      icon: Radio,
    };
  }
}

export default async function StatusPage() {
  const mediaConfigured = Boolean(livekitConfig());
  const [database, realtime] = await Promise.all([
    databaseCheck(),
    realtimeCheck(),
  ]);

  const checks: Check[] = [
    database,
    realtime,
    {
      name: "Voice and video",
      detail: mediaConfigured
        ? "LiveKit credentials are present; media tokens can be issued."
        : "LiveKit is not configured on this deployment. Voice rooms report MEDIA_NOT_CONFIGURED.",
      state: mediaConfigured ? "operational" : "unconfigured",
      icon: Video,
    },
  ];

  const overall = checks.every((check) => check.state === "operational")
    ? "operational"
    : checks.some((check) => check.state === "degraded")
      ? "degraded"
      : "partial";

  const labels = {
    operational: { tone: "success" as const, text: "All systems operational" },
    degraded: { tone: "danger" as const, text: "A dependency is degraded" },
    partial: {
      tone: "warning" as const,
      text: "Optional capability not configured",
    },
  };

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-14 sm:px-6">
      <div className="flex items-center gap-2">
        <Activity className="size-5 text-accent" aria-hidden="true" />
        <h1 className="text-page font-semibold">Service status</h1>
      </div>
      <p className="mt-2 text-meta text-muted">
        Checks run when this page loads. They are not a substitute for
        monitoring, and they never report an unconfigured integration as
        healthy.
      </p>

      <div className="mt-6 flex items-center justify-between gap-3 rounded-md border border-line/35 bg-surface p-4">
        <span className="text-meta font-medium">Current state</span>
        <Badge tone={labels[overall].tone}>{labels[overall].text}</Badge>
      </div>

      <ul className="mt-4 flex flex-col gap-3">
        {checks.map((check) => (
          <li
            key={check.name}
            className="flex items-start gap-4 rounded-md border border-line/35 bg-surface p-4"
          >
            <span className="grid size-9 shrink-0 place-items-center rounded-sm border border-line/35 bg-raised text-accent">
              <check.icon className="size-4" aria-hidden="true" />
            </span>
            <div className="flex-1">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-meta font-semibold">{check.name}</h2>
                <Badge
                  tone={
                    check.state === "operational"
                      ? "success"
                      : check.state === "degraded"
                        ? "danger"
                        : "warning"
                  }
                >
                  {check.state === "operational"
                    ? "Operational"
                    : check.state === "degraded"
                      ? "Degraded"
                      : "Not configured"}
                </Badge>
              </div>
              <p className="mt-1 text-meta text-muted">{check.detail}</p>
            </div>
          </li>
        ))}
      </ul>

      <p className="mt-6 text-caption text-muted">
        Machine-readable endpoints:{" "}
        <code className="rounded-xs bg-surface px-1.5 py-0.5">
          /api/v1/health/live
        </code>{" "}
        and{" "}
        <code className="rounded-xs bg-surface px-1.5 py-0.5">
          /api/v1/health/ready
        </code>
        .
      </p>
    </div>
  );
}

"use client";

import { Activity, AlertTriangle, CheckCircle2, RefreshCw, ShieldCheck } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { MonitorCard } from "@/components/dashboard/monitor-card";
import { MonitorManager } from "@/components/dashboard/monitor-manager";
import { StatCard } from "@/components/dashboard/stat-card";
import { ThemeToggle } from "@/components/theme-toggle";
import { Button } from "@/components/ui/button";
import type { StatusResponse } from "@/lib/types";

const emptyState: StatusResponse = {
  checkedAt: new Date(0).toISOString(),
  total: 0,
  up: 0,
  down: 0,
  skipped: 0,
  results: [],
  hasData: false,
};

export function Dashboard() {
  const [status, setStatus] = useState<StatusResponse>(emptyState);
  const [loading, setLoading] = useState(true);
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      const response = await fetch("/api/status", { cache: "no-store" });
      if (!response.ok) throw new Error("Could not load monitoring status");
      setStatus((await response.json()) as StatusResponse);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load monitoring status");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    async function loadInitialStatus() {
      try {
        const response = await fetch("/api/status", { cache: "no-store" });
        if (!response.ok) throw new Error("Could not load monitoring status");
        setStatus((await response.json()) as StatusResponse);
        setError(null);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Could not load monitoring status");
      } finally {
        setLoading(false);
      }
    }

    void loadInitialStatus();
    const interval = setInterval(() => void refresh(), 60_000);
    return () => clearInterval(interval);
  }, [refresh]);

  async function checkAll() {
    setChecking(true);
    setError(null);
    try {
      const response = await fetch("/api/dashboard/check", { method: "POST" });
      const body = await response.json();
      if (!response.ok) throw new Error(body.message ?? "Check failed");
      setStatus({ ...body, hasData: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Check failed");
    } finally {
      setChecking(false);
    }
  }

  const lastChecked = status.hasData && status.checkedAt !== new Date(0).toISOString()
    ? new Date(status.checkedAt).toLocaleString()
    : "Not checked yet";

  return (
    <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6 lg:px-8 lg:py-12">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="rounded-xl bg-primary p-2.5 text-primary-foreground shadow-sm">
            <Activity className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Monitorly</h1>
            <p className="text-sm text-muted-foreground">Personal render keep-alive monitor</p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <span className="hidden items-center gap-1.5 text-xs text-muted-foreground sm:inline-flex">
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" /> Scheduler protected
          </span>
          <ThemeToggle />
          <MonitorManager onSaved={refresh} />
          <Button onClick={() => void checkAll()} disabled={checking || loading}>
            <RefreshCw className={`h-4 w-4 ${checking ? "animate-spin" : ""}`} aria-hidden="true" />
            {checking ? "Checking..." : "Check All Now"}
          </Button>
        </div>
      </header>

      <section className="mt-8" aria-label="Monitoring overview">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-semibold">Overview</h2>
          <p className="text-xs text-muted-foreground">Last checked: {lastChecked}</p>
        </div>

        <div className="mt-4 grid gap-4 sm:grid-cols-3">
          <StatCard
            label="Total websites"
            value={status.total}
            icon={Activity}
            accent="neutral"
            hint="Enabled monitors"
          />
          <StatCard
            label="Operational"
            value={status.up}
            icon={CheckCircle2}
            accent="up"
            hint="Responding correctly"
          />
          <StatCard
            label="Unavailable"
            value={status.down}
            icon={AlertTriangle}
            accent="down"
            hint="Failed or timed out"
          />
        </div>
      </section>

      {error ? (
        <div className="mt-6 rounded-lg border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-700 dark:text-red-400" role="alert">
          {error}
        </div>
      ) : null}

      <section className="mt-10" aria-label="Monitored websites">
        <div className="flex items-center justify-between gap-4">
          <h2 className="text-lg font-semibold">Websites</h2>
          {status.skipped > 0 ? (
            <span className="text-xs text-muted-foreground">{status.skipped} disabled</span>
          ) : null}
        </div>

        {loading ? (
          <div className="mt-4 grid gap-4 md:grid-cols-2">
            {[1, 2].map((key) => (
              <div key={key} className="h-44 animate-pulse rounded-xl bg-muted" />
            ))}
          </div>
        ) : status.results.length === 0 ? (
          <div className="mt-4 rounded-xl border border-dashed p-10 text-center">
            <p className="font-medium">No results yet</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Click &quot;Check All Now&quot; or wait for the scheduled check to populate the dashboard.
            </p>
          </div>
        ) : (
          <div className="mt-4 grid gap-4 md:grid-cols-2">
            {status.results.map((monitor) => (
              <MonitorCard key={monitor.id} monitor={monitor} />
            ))}
          </div>
        )}
      </section>

      <footer className="mt-12 border-t pt-6 text-xs text-muted-foreground">
        Monitoring runs independently through <code className="font-mono">/api/keep-alive</code> and an external scheduler.
      </footer>
    </main>
  );
}

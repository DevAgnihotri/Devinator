import { readFile } from "node:fs/promises";
import path from "node:path";
import { isPublicHostname } from "./security";
import type { CheckSummary, MonitorConfig, MonitorResult } from "./types";
import { parseMonitors, validateMonitorUrl } from "./validation";

const REQUEST_TIMEOUT_MS = 8_000;
const MAX_CONCURRENCY = 5;

let cachedSummary: CheckSummary | null = null;
let monitorsFilePromise: Promise<MonitorConfig[]> | null = null;

export function hasCachedSummary(): boolean {
  return cachedSummary !== null;
}

export function getCachedSummary(): CheckSummary {
  if (!cachedSummary) {
    return {
      checkedAt: new Date(0).toISOString(),
      total: 0,
      up: 0,
      down: 0,
      skipped: 0,
      results: [],
    };
  }
  return cachedSummary;
}

async function readMonitorConfigFile(): Promise<MonitorConfig[]> {
  return readFile(path.join(process.cwd(), "data", "monitors.json"), "utf8").then(parseMonitors);
}

async function loadMonitors(): Promise<MonitorConfig[]> {
  if (!monitorsFilePromise) {
    monitorsFilePromise = readMonitorConfigFile().catch((error: unknown) => {
      monitorsFilePromise = null;
      throw error;
    });
  }
  return monitorsFilePromise;
}

export async function getMonitorConfig(): Promise<MonitorConfig[]> {
  return readMonitorConfigFile();
}

function describeError(error: unknown): string {
  if (error instanceof Error) {
    if (error.name === "AbortError") return "Request timed out";
    return error.message;
  }
  return "Unknown network error";
}

async function checkOne(
  monitor: MonitorConfig,
  options: { urlOverride?: string; allowPrivateForTest?: boolean } = {},
): Promise<MonitorResult> {
  const checkedAt = new Date().toISOString();

  try {
    const safeUrl = options.urlOverride ?? validateMonitorUrl(monitor.url);
    if (!options.allowPrivateForTest && !isPublicHostname(new URL(safeUrl).hostname)) {
      throw new Error("Destination hostname is not public");
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
    const startedAt = performance.now();

    try {
      const response = await fetch(safeUrl, {
        method: "GET",
        headers: { "User-Agent": "Monitorly/1.0 (+personal uptime monitor)" },
        signal: controller.signal,
        redirect: "follow",
        cache: "no-store",
      });

      const responseTimeMs = Math.round(performance.now() - startedAt);
      const httpStatus = response.status;
      // Drain the response body so the connection can be reused/released.
      await response.arrayBuffer().catch(() => undefined);

      return {
        id: monitor.id,
        name: monitor.name,
        url: monitor.url,
        status: httpStatus >= 200 && httpStatus < 400 ? "UP" : "DOWN",
        httpStatus,
        responseTimeMs,
        checkedAt,
        error: httpStatus >= 400 ? `HTTP ${httpStatus}` : null,
      };
    } finally {
      clearTimeout(timeout);
    }
  } catch (error) {
    return {
      id: monitor.id,
      name: monitor.name,
      url: monitor.url,
      status: "DOWN",
      httpStatus: null,
      responseTimeMs: null,
      checkedAt,
      error: describeError(error),
    };
  }
}

async function mapWithConcurrency<T, R>(
  items: T[],
  limit: number,
  worker: (item: T) => Promise<R>,
): Promise<R[]> {
  const results = new Array<R>(items.length);
  let nextIndex = 0;

  const runners = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (nextIndex < items.length) {
      const index = nextIndex++;
      results[index] = await worker(items[index]);
    }
  });

  await Promise.all(runners);
  return results;
}

export async function checkOneForTest(monitor: MonitorConfig): Promise<MonitorResult> {
  return checkOne(monitor, { urlOverride: monitor.url, allowPrivateForTest: true });
}

export async function runChecks(): Promise<CheckSummary> {
  const monitors = await loadMonitors();
  const enabled = monitors.filter((monitor) => monitor.enabled);
  const checkedAt = new Date().toISOString();

  const results = await mapWithConcurrency(enabled, MAX_CONCURRENCY, checkOne);
  const up = results.filter((result) => result.status === "UP").length;

  const summary: CheckSummary = {
    checkedAt,
    total: enabled.length,
    up,
    down: results.length - up,
    skipped: monitors.length - enabled.length,
    results,
  };

  cachedSummary = summary;
  return summary;
}

import { isPublicHostname } from "./security";
import type { MonitorConfig } from "./types";

const MAX_URL_LENGTH = 2048;
const MAX_MONITORS = 50;
const MAX_ID_LENGTH = 64;
const MAX_NAME_LENGTH = 100;

export function validateMonitorUrl(value: unknown): string {
  if (typeof value !== "string" || value.trim().length === 0) {
    throw new Error("URL must be a non-empty string");
  }

  const candidate = value.trim();
  if (candidate.length > MAX_URL_LENGTH) {
    throw new Error("URL is too long");
  }

  let url: URL;
  try {
    url = new URL(candidate);
  } catch {
    throw new Error("URL must be a valid absolute URL");
  }

  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new Error("Only HTTP and HTTPS URLs are allowed");
  }

  if (url.username || url.password) {
    throw new Error("URL credentials are not allowed");
  }

  const defaultPort = url.protocol === "https:" ? "443" : "80";
  if (url.port && url.port !== defaultPort) {
    throw new Error("Non-default ports are not allowed");
  }

  if (!isPublicHostname(url.hostname)) {
    throw new Error("Private, loopback, link-local, or internal hostnames are not allowed");
  }

  return url.toString();
}

export function validateMonitorsList(input: unknown): MonitorConfig[] {
  if (!Array.isArray(input)) {
    throw new Error("Monitors must be an array");
  }
  if (input.length > MAX_MONITORS) {
    throw new Error(`A maximum of ${MAX_MONITORS} monitors is allowed`);
  }

  const ids = new Set<string>();

  return input.map((item, index) => {
    if (typeof item !== "object" || item === null) {
      throw new Error(`Monitor at index ${index} must be an object`);
    }

    const record = item as Record<string, unknown>;
    const id = typeof record.id === "string" ? record.id.trim() : "";
    const name = typeof record.name === "string" ? record.name.trim() : "";
    const enabled = record.enabled === true;

    if (!id) throw new Error(`Monitor at index ${index} is missing a valid id`);
    if (id.length > MAX_ID_LENGTH) throw new Error(`Monitor at index ${index} has an id that is too long`);
    if (ids.has(id)) throw new Error(`Duplicate monitor id: ${id}`);
    ids.add(id);

    if (!name) throw new Error(`Monitor at index ${index} is missing a valid name`);
    if (name.length > MAX_NAME_LENGTH) throw new Error(`Monitor at index ${index} has a name that is too long`);

    return {
      id,
      name,
      url: validateMonitorUrl(record.url),
      enabled,
    };
  });
}

export function parseMonitors(raw: string): MonitorConfig[] {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new Error("monitors.json is not valid JSON");
  }

  if (
    typeof parsed !== "object" ||
    parsed === null ||
    !Array.isArray((parsed as { monitors?: unknown }).monitors)
  ) {
    throw new Error("monitors.json must contain a monitors array");
  }

  return validateMonitorsList((parsed as { monitors: unknown }).monitors);
}

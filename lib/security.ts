import { createHash, timingSafeEqual } from "node:crypto";
import type { NextRequest } from "next/server";

const BLOCKED_HOSTNAMES = new Set([
  "localhost",
  "localhost.localdomain",
  "ip6-localhost",
  "ip6-loopback",
  "metadata.google.internal",
  "metadata",
  "instance-data",
]);

const BLOCKED_HOSTNAME_SUFFIXES = [
  ".localhost",
  ".local",
  ".internal",
  ".localdomain",
  ".home.arpa",
];

function parseIpv4(value: string): number[] | null {
  const parts = value.split(".");
  if (parts.length !== 4) return null;

  const octets: number[] = [];
  for (const part of parts) {
    if (!/^\d{1,3}$/.test(part)) return null;
    const octet = Number(part);
    if (octet > 255) return null;
    octets.push(octet);
  }
  return octets;
}

function isBlockedIpv4(value: string): boolean {
  const octets = parseIpv4(value);
  if (!octets) return false;
  const [a, b] = octets;

  if (a === 0 || a === 10 || a === 127) return true;
  if (a === 100 && b >= 64 && b <= 127) return true;
  if (a === 169 && b === 254) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 0) return true;
  if (a === 192 && b === 168) return true;
  if (a === 198 && (b === 18 || b === 19)) return true;
  if (a === 203 && b === 0) return true;
  if (a >= 224) return true;

  return false;
}

function normalizeIpv6(value: string): string {
  return value.toLowerCase().replace(/^\[|\]$/g, "");
}

function isBlockedIpv6(value: string): boolean {
  const host = normalizeIpv6(value);

  if (host === "::" || host === "::1") return true;
  if (host.startsWith("fc") || host.startsWith("fd")) return true;
  if (host.startsWith("fe8") || host.startsWith("fe9") || host.startsWith("fea") || host.startsWith("feb")) {
    return true;
  }

  const mapped = host.match(/^::ffff:(\d{1,3}(?:\.\d{1,3}){3})$/);
  if (mapped) return isBlockedIpv4(mapped[1]);

  return false;
}

export function isPublicHostname(hostname: string): boolean {
  const normalized = hostname.trim().toLowerCase().replace(/\.$/, "");

  if (!normalized) return false;
  if (BLOCKED_HOSTNAMES.has(normalized)) return false;
  if (BLOCKED_HOSTNAME_SUFFIXES.some((suffix) => normalized.endsWith(suffix))) return false;

  if (isBlockedIpv4(normalized)) return false;
  if (normalized.includes(":") && isBlockedIpv6(normalized)) return false;

  return true;
}

function getConfiguredToken(): string | null {
  const token = process.env.MONITOR_TOKEN;
  return token && token.length > 0 ? token : null;
}

function safeEqual(a: string, b: string): boolean {
  const aHash = createHash("sha256").update(a).digest();
  const bHash = createHash("sha256").update(b).digest();
  return timingSafeEqual(aHash, bHash);
}

export function isAuthorized(request: NextRequest): boolean {
  const expected = getConfiguredToken();
  if (!expected) return false;

  const headerToken = request.headers.get("x-monitor-token");
  const authHeader = request.headers.get("authorization");
  const bearerToken = authHeader?.startsWith("Bearer ") ? authHeader.slice(7) : null;
  const provided = headerToken ?? bearerToken;

  if (!provided) return false;
  return safeEqual(provided, expected);
}

export function isMonitorTokenConfigured(): boolean {
  return getConfiguredToken() !== null;
}

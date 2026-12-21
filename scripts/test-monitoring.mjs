import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { setTimeout as delay } from "node:timers/promises";
import fs from "node:fs/promises";
import path from "node:path";

const PORT = 3110;
const BASE = `http://127.0.0.1:${PORT}`;
const TOKEN = "test-token-123";

async function waitForServer(url, attempts = 120) {
  for (let i = 0; i < attempts; i++) {
    try {
      const response = await fetch(url);
      await response.arrayBuffer();
      return;
    } catch {
      await delay(250);
    }
  }
  throw new Error(`Server did not start: ${url}`);
}

function startNext() {
  const nextBin = path.join(process.cwd(), "node_modules", "next", "dist", "bin", "next");
  return spawn(process.execPath, [nextBin, "dev", "-p", String(PORT)], {
    cwd: process.cwd(),
    env: {
      ...process.env,
      MONITOR_TOKEN: TOKEN,
      // Keep GitHub write tests offline; route wiring is still verified via 500 response.
      GITHUB_TOKEN: "",
      GITHUB_REPO: "",
    },
    stdio: ["ignore", "pipe", "pipe"],
  });
}

const configPath = path.join(process.cwd(), "data", "monitors.json");
const originalConfig = await fs.readFile(configPath, "utf8");

// Real public endpoints: success, HTTP error, DNS failure, and disabled entry.
const testConfig = {
  monitors: [
    { id: "1", name: "Example", url: "https://example.com", enabled: true },
    { id: "2", name: "HTTP error", url: "https://httpstat.us/500", enabled: true },
    { id: "3", name: "Bad host", url: "https://this-host-does-not-exist-monitorly.invalid", enabled: true },
    { id: "4", name: "Disabled", url: "https://example.com", enabled: false },
  ],
};

let next;
try {
  await fs.writeFile(configPath, JSON.stringify(testConfig, null, 2));

  next = startNext();
  next.stdout.on("data", (chunk) => process.stdout.write(`[next] ${chunk}`));
  next.stderr.on("data", (chunk) => process.stderr.write(`[next:err] ${chunk}`));
  next.on("exit", (code) => process.stderr.write(`[next] exited with code ${code}\n`));

  await waitForServer(`${BASE}/api/status`);

  const unauthorized = await fetch(`${BASE}/api/keep-alive`);
  assert.equal(unauthorized.status, 401, "keep-alive should reject missing token");

  const badToken = await fetch(`${BASE}/api/keep-alive`, { headers: { "x-monitor-token": "wrong" } });
  assert.equal(badToken.status, 401, "keep-alive should reject wrong token");

  const keepAlive = await fetch(`${BASE}/api/keep-alive`, {
    headers: { "x-monitor-token": TOKEN },
  });
  const body = await keepAlive.json();

  assert.equal(keepAlive.status, 200);
  assert.equal(body.ok, true);
  assert.equal(body.total, 3);
  assert.equal(body.skipped, 1);
  assert.equal(body.results.length, 3);
  assert.equal(body.up + body.down, 3);

  const example = body.results.find((result) => result.id === "1");
  assert.equal(example.status, "UP");
  assert.equal(example.httpStatus, 200);
  assert.ok(typeof example.responseTimeMs === "number");

  const badHost = body.results.find((result) => result.id === "3");
  assert.equal(badHost.status, "DOWN");
  assert.equal(badHost.httpStatus, null);

  const status = await (await fetch(`${BASE}/api/status`)).json();
  assert.equal(status.hasData, true);
  assert.equal(status.results.length, 3);

  const manual = await (await fetch(`${BASE}/api/dashboard/check`, { method: "POST" })).json();
  assert.equal(manual.ok, true);
  assert.equal(manual.results.length, 3);

  const config = await (await fetch(`${BASE}/api/monitors`)).json();
  assert.equal(config.monitors.length, 4);

  const editUnauthorized = await fetch(`${BASE}/api/monitors`, { method: "PUT" });
  assert.equal(editUnauthorized.status, 401, "monitor editing should require the token");

  const editBadUrl = await fetch(`${BASE}/api/monitors`, {
    method: "PUT",
    headers: { "Content-Type": "application/json", "x-monitor-token": TOKEN },
    body: JSON.stringify({ monitors: [{ id: "x", name: "Bad", url: "http://localhost", enabled: true }] }),
  });
  assert.equal(editBadUrl.status, 400, "monitor editing should reject private URLs");

  const editNoGithub = await fetch(`${BASE}/api/monitors`, {
    method: "PUT",
    headers: { "Content-Type": "application/json", "x-monitor-token": TOKEN },
    body: JSON.stringify({ monitors: testConfig.monitors }),
  });
  assert.equal(editNoGithub.status, 500, "monitor editing should surface missing GitHub config");
  const editNoGithubBody = await editNoGithub.json();
  assert.match(editNoGithubBody.message, /GITHUB_TOKEN/);

  console.log("\nAll integration tests passed.");
} finally {
  await fs.writeFile(configPath, originalConfig);
  if (next && !next.killed) next.kill("SIGTERM");
}

import assert from "node:assert/strict";
import http from "node:http";
import { tsImport } from "tsx/esm/api";

const server = http.createServer((_req, res) => {
  // Never respond; the monitor's AbortController should end the request.
  res.on("close", () => undefined);
});

await new Promise((resolve) => server.listen(3112, "127.0.0.1", resolve));

try {
  const { checkOneForTest } = await tsImport("../lib/monitor.ts", import.meta.url);
  const started = Date.now();
  const result = await checkOneForTest({
    id: "timeout",
    name: "Timeout fixture",
    url: "http://127.0.0.1:3112",
    enabled: true,
  });
  const elapsed = Date.now() - started;

  assert.equal(result.status, "DOWN");
  assert.equal(result.httpStatus, null);
  assert.match(result.error, /timed out/i);
  assert.ok(elapsed < 9500, `expected abort near 8s timeout, took ${elapsed}ms`);
  console.log(`Timeout test passed (${elapsed}ms).`);
} finally {
  server.closeAllConnections();
  server.close();
}

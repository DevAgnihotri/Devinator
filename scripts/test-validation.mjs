import assert from "node:assert/strict";

const { validateMonitorUrl, parseMonitors, validateMonitorsList } = await import("tsx/esm/api").then(async ({ tsImport }) => {
  const validationModule = await tsImport("../lib/validation.ts", import.meta.url);
  return {
    validateMonitorUrl: validationModule.validateMonitorUrl,
    parseMonitors: validationModule.parseMonitors,
    validateMonitorsList: validationModule.validateMonitorsList,
  };
});

const valid = validateMonitorUrl("https://example.com/path?q=1");
assert.equal(valid, "https://example.com/path?q=1");

for (const bad of [
  "http://localhost",
  "http://127.0.0.1",
  "http://192.168.1.1",
  "http://10.0.0.1",
  "http://169.254.169.254/latest/meta-data",
  "http://[::1]/",
  "http://metadata.google.internal",
  "ftp://example.com",
  "javascript:alert(1)",
  "https://user:pass@example.com",
  "http://example.com:8080",
]) {
  assert.throws(() => validateMonitorUrl(bad), `expected rejection: ${bad}`);
}

const parsed = parseMonitors(JSON.stringify({
  monitors: [{ id: "1", name: "Example", url: "https://example.com", enabled: true }],
}));
assert.equal(parsed[0].url, "https://example.com/");

assert.throws(() => parseMonitors("{}"));
assert.throws(() => parseMonitors('{"monitors":[{"id":"1","name":"x","url":"http://localhost","enabled":true}]}'));

const list = validateMonitorsList([
  { id: "a", name: "A", url: "https://example.com", enabled: true },
  { id: "b", name: "B", url: "https://example.org", enabled: false },
]);
assert.equal(list.length, 2);
assert.equal(list[1].enabled, false);

assert.throws(() => validateMonitorsList([
  { id: "a", name: "A", url: "https://example.com", enabled: true },
  { id: "a", name: "B", url: "https://example.org", enabled: true },
]), "duplicate ids should be rejected");

assert.throws(() => validateMonitorsList([
  { id: "a", name: "A", url: "http://127.0.0.1", enabled: true },
]), "private URLs should be rejected");

assert.throws(() => validateMonitorsList("not-an-array"));
assert.throws(() => validateMonitorsList(Array.from({ length: 51 }, (_, i) => ({
  id: String(i), name: `M${i}`, url: "https://example.com", enabled: true,
}))), "too many monitors should be rejected");

console.log("Validation tests passed.");

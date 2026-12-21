"use client";

import { Loader2, Plus, Save, Settings2, Trash2, X } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import type { MonitorConfig } from "@/lib/types";

const inputClass =
  "mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-sm shadow-sm outline-none focus-visible:ring-2 focus-visible:ring-ring";

export function MonitorManager({ onSaved }: { onSaved: () => void }) {
  const [open, setOpen] = useState(false);
  const [token, setToken] = useState("");
  const [monitors, setMonitors] = useState<MonitorConfig[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  async function load() {
    setLoading(true);
    setError(null);
    setSuccess(null);
    try {
      const response = await fetch("/api/monitors", { cache: "no-store" });
      const body = await response.json();
      if (!response.ok) throw new Error(body.message ?? "Could not load websites");
      setMonitors(body.monitors as MonitorConfig[]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load websites");
    } finally {
      setLoading(false);
    }
  }

  function openManager() {
    setOpen(true);
    void load();
  }

  function update(index: number, patch: Partial<MonitorConfig>) {
    setMonitors((current) => current.map((item, i) => (i === index ? { ...item, ...patch } : item)));
  }

  function add() {
    const id = `m-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setMonitors((current) => [...current, { id, name: "", url: "https://", enabled: true }]);
  }

  function remove(index: number) {
    setMonitors((current) => current.filter((_, i) => i !== index));
  }

  async function save() {
    if (!token.trim()) {
      setError("Enter your MONITOR_TOKEN (the same one used by cron-job.org) first.");
      return;
    }

    setSaving(true);
    setError(null);
    setSuccess(null);

    try {
      const response = await fetch("/api/monitors", {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          "x-monitor-token": token.trim(),
        },
        body: JSON.stringify({ monitors }),
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.message ?? "Could not save websites");

      setMonitors(body.monitors as MonitorConfig[]);
      setSuccess("Saved to GitHub. Vercel will redeploy automatically in about 1–2 minutes; the next scheduled check will use the new list.");
      setToken("");
      onSaved();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save websites");
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <Button variant="outline" onClick={openManager}>
        <Settings2 className="h-4 w-4" aria-hidden="true" />
        Manage
      </Button>

      {open ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Manage monitored websites"
        >
          <Card className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden">
            <div className="flex items-start justify-between gap-4 border-b p-5">
              <div>
                <h2 className="text-lg font-semibold">Manage websites</h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  Edits are committed to <code className="font-mono text-xs">data/monitors.json</code> in your private GitHub repo.
                </p>
              </div>
              <Button variant="outline" size="icon" aria-label="Close" onClick={() => setOpen(false)}>
                <X className="h-4 w-4" />
              </Button>
            </div>

            <div className="space-y-4 overflow-y-auto p-5">
              <label className="block text-sm font-medium">
                Monitor token
                <input
                  type="password"
                  autoComplete="off"
                  className={inputClass}
                  placeholder="Enter your MONITOR_TOKEN"
                  value={token}
                  onChange={(event) => setToken(event.target.value)}
                />
                <span className="mt-1 block text-xs font-normal text-muted-foreground">
                  Same secret as cron-job.org. Used only for this request, never stored in the browser.
                </span>
              </label>

              {error ? (
                <p className="rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-700 dark:text-red-400" role="alert">
                  {error}
                </p>
              ) : null}

              {success ? (
                <p className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3 text-sm text-emerald-700 dark:text-emerald-400" role="status">
                  {success}
                </p>
              ) : null}

              {loading ? (
                <div className="space-y-3">
                  {[1, 2].map((key) => (
                    <div key={key} className="h-28 animate-pulse rounded-lg bg-muted" />
                  ))}
                </div>
              ) : (
                <div className="space-y-3">
                  {monitors.map((monitor, index) => (
                    <div key={monitor.id} className="space-y-2 rounded-lg border p-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs text-muted-foreground">
                          #{index + 1} · id: {monitor.id}
                        </span>
                        <Button variant="outline" size="sm" onClick={() => remove(index)} aria-label={`Remove ${monitor.name || `website ${index + 1}`}`}>
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                      <div className="grid gap-2 sm:grid-cols-2">
                        <label className="block text-xs font-medium text-muted-foreground">
                          Name
                          <input
                            className={inputClass}
                            value={monitor.name}
                            onChange={(event) => update(index, { name: event.target.value })}
                            placeholder="Backend API"
                          />
                        </label>
                        <label className="block text-xs font-medium text-muted-foreground">
                          URL
                          <input
                            type="url"
                            className={inputClass}
                            value={monitor.url}
                            onChange={(event) => update(index, { url: event.target.value })}
                            placeholder="https://backend.onrender.com"
                          />
                        </label>
                      </div>
                      <label className="flex items-center gap-2 text-xs text-muted-foreground">
                        <input
                          type="checkbox"
                          className="h-4 w-4"
                          checked={monitor.enabled}
                          onChange={(event) => update(index, { enabled: event.target.checked })}
                        />
                        Enabled
                      </label>
                    </div>
                  ))}

                  {monitors.length === 0 ? (
                    <p className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
                      No websites yet. Add one below.
                    </p>
                  ) : null}
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t p-5">
              <Button variant="outline" onClick={add}>
                <Plus className="h-4 w-4" aria-hidden="true" />
                Add website
              </Button>
              <div className="flex gap-2">
                <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
                <Button onClick={() => void save()} disabled={saving || loading}>
                  {saving ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Save className="h-4 w-4" aria-hidden="true" />}
                  {saving ? "Saving..." : "Save changes"}
                </Button>
              </div>
            </div>
          </Card>
        </div>
      ) : null}
    </>
  );
}

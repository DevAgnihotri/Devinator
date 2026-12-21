import { Clock, ExternalLink, Globe, Timer } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import type { MonitorResult } from "@/lib/types";

function formatCheckedAt(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString();
}

function formatResponseTime(value: number | null): string {
  return value === null ? "—" : `${value} ms`;
}

export function MonitorCard({ monitor }: { monitor: MonitorResult }) {
  const isUp = monitor.status === "UP";

  return (
    <Card className="group overflow-hidden transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md">
      <CardContent className="p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex min-w-0 items-start gap-3">
            <div
              className={`mt-0.5 rounded-lg p-2 ${
                isUp
                  ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                  : "bg-red-500/10 text-red-600 dark:text-red-400"
              }`}
            >
              <Globe className="h-4 w-4" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h3 className="truncate font-semibold">{monitor.name}</h3>
              <a
                href={monitor.url}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-0.5 inline-flex max-w-full items-center gap-1 truncate text-xs text-muted-foreground hover:text-foreground"
              >
                <span className="truncate">{monitor.url}</span>
                <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
              </a>
            </div>
          </div>
          <Badge variant={isUp ? "up" : "down"}>
            <span
              className={`h-1.5 w-1.5 rounded-full ${isUp ? "bg-emerald-500" : "bg-red-500"}`}
              aria-hidden="true"
            />
            {monitor.status}
          </Badge>
        </div>

        <div className="mt-5 grid grid-cols-2 gap-3 border-t pt-4 sm:grid-cols-3">
          <div>
            <p className="text-xs text-muted-foreground">HTTP status</p>
            <p className="mt-1 font-medium tabular-nums">{monitor.httpStatus ?? "—"}</p>
          </div>
          <div>
            <p className="flex items-center gap-1 text-xs text-muted-foreground">
              <Timer className="h-3 w-3" aria-hidden="true" /> Response time
            </p>
            <p className="mt-1 font-medium tabular-nums">{formatResponseTime(monitor.responseTimeMs)}</p>
          </div>
          <div className="col-span-2 sm:col-span-1">
            <p className="flex items-center gap-1 text-xs text-muted-foreground">
              <Clock className="h-3 w-3" aria-hidden="true" /> Last checked
            </p>
            <p className="mt-1 truncate text-sm font-medium">{formatCheckedAt(monitor.checkedAt)}</p>
          </div>
        </div>

        {monitor.error ? (
          <p className="mt-3 truncate text-xs text-muted-foreground" title={monitor.error}>
            {monitor.error}
          </p>
        ) : null}
      </CardContent>
    </Card>
  );
}

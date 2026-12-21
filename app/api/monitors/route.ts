import { noStoreJson, serverErrorResponse, unauthorizedResponse } from "@/lib/api-response";
import { commitMonitors } from "@/lib/github";
import { getMonitorConfig } from "@/lib/monitor";
import { isAuthorized } from "@/lib/security";
import { validateMonitorsList } from "@/lib/validation";
import type { NextRequest } from "next/server";

export async function GET(request: NextRequest) {
  // Reading the request URL opts this handler into request-time rendering under Cache Components.
  void request.url;

  try {
    return noStoreJson({ monitors: await getMonitorConfig() });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not read monitor configuration";
    return serverErrorResponse(message);
  }
}

export async function PUT(request: NextRequest) {
  if (!isAuthorized(request)) return unauthorizedResponse();

  try {
    const body = (await request.json()) as { monitors?: unknown };
    const monitors = validateMonitorsList(body.monitors);
    const { commitSha } = await commitMonitors(monitors);

    return noStoreJson({ ok: true, monitors, commitSha });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not save monitor configuration";

    if (message.startsWith("GITHUB_") || message.startsWith("GitHub ") || message.includes("GITHUB_TOKEN")) {
      return serverErrorResponse(message);
    }

    return noStoreJson({ error: "Bad Request", message }, 400);
  }
}

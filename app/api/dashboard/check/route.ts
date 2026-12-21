import { noStoreJson, serverErrorResponse } from "@/lib/api-response";
import { isMonitorTokenConfigured } from "@/lib/security";
import type { NextRequest } from "next/server";

export async function POST(request: NextRequest) {
  if (!isMonitorTokenConfigured()) {
    return serverErrorResponse("MONITOR_TOKEN is not configured on the server.");
  }

  try {
    const origin = new URL(request.url).origin;
    const response = await fetch(`${origin}/api/check`, {
      method: "POST",
      headers: { "x-monitor-token": process.env.MONITOR_TOKEN! },
      cache: "no-store",
    });

    const body = await response.json();
    return noStoreJson(body, response.status);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not start the check";
    return serverErrorResponse(message);
  }
}

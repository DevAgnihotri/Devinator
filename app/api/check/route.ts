import { noStoreJson, serverErrorResponse, unauthorizedResponse } from "@/lib/api-response";
import { runChecks } from "@/lib/monitor";
import { isAuthorized } from "@/lib/security";
import type { NextRequest } from "next/server";

export async function POST(request: NextRequest) {
  if (!isAuthorized(request)) return unauthorizedResponse();

  try {
    const summary = await runChecks();
    return noStoreJson({
      ok: true,
      ...summary,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unexpected monitoring error";
    return serverErrorResponse(message);
  }
}

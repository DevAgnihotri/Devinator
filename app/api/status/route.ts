import { noStoreJson } from "@/lib/api-response";
import { getCachedSummary, hasCachedSummary } from "@/lib/monitor";
import type { NextRequest } from "next/server";

export async function GET(request: NextRequest) {
  // Reading the request URL opts this handler into request-time rendering under Cache Components.
  void request.url;

  return noStoreJson({
    ...getCachedSummary(),
    hasData: hasCachedSummary(),
  });
}

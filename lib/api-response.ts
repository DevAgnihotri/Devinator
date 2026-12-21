export function unauthorizedResponse() {
  return Response.json(
    {
      error: "Unauthorized",
      message: "A valid MONITOR_TOKEN header is required.",
    },
    { status: 401, headers: { "Cache-Control": "no-store" } },
  );
}

export function serverErrorResponse(message: string) {
  return Response.json(
    {
      error: "Internal Server Error",
      message,
    },
    { status: 500, headers: { "Cache-Control": "no-store" } },
  );
}

export function noStoreJson(data: unknown, status = 200) {
  return Response.json(data, { status, headers: { "Cache-Control": "no-store" } });
}

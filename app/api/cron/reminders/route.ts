import { isValidCronAuthorization } from "@/lib/cron-auth";
import { runDueDateReminders } from "@/lib/reminder-runner";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 60;

export async function GET(request: Request) {
  if (
    !isValidCronAuthorization(
      request.headers.get("authorization"),
      process.env.CRON_SECRET,
    )
  ) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const result = await runDueDateReminders();
  return Response.json(result, {
    status: result.failed > 0 ? 500 : 200,
    headers: { "Cache-Control": "no-store" },
  });
}

// Keep the manual trigger and the old scheduler working during cutover.
export const POST = GET;

// Next.js otherwise implements HEAD by calling GET, which would send reminders.
export function HEAD() {
  return new Response(null, { status: 405, headers: { Allow: "GET, POST" } });
}

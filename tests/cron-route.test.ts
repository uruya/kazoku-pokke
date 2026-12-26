import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { runDueDateReminders } = vi.hoisted(() => ({ runDueDateReminders: vi.fn() }));
vi.mock("@/lib/reminder-runner", () => ({ runDueDateReminders }));
vi.mock("@/lib/cron-auth", async () => import("../lib/cron-auth"));

import { GET, POST, HEAD } from "../app/api/cron/reminders/route";

beforeEach(() => {
  vi.stubEnv("CRON_SECRET", "test-cron-secret");
  runDueDateReminders.mockReset();
  runDueDateReminders.mockResolvedValue({ emailSent: 1, pushSent: 1, failed: 0 });
});
afterEach(() => vi.unstubAllEnvs());

describe.each([GET, POST])("reminder scheduler handler", (handler) => {
  it.each([undefined, "Bearer wrong"])("rejects unauthorized requests (%s)", async (authorization) => {
    const response = await handler(new Request("https://example.com/api/cron/reminders", {
      headers: authorization ? { Authorization: authorization } : {},
    }));
    expect(response.status).toBe(401);
    expect(runDueDateReminders).not.toHaveBeenCalled();
  });

  it("fails closed when the server secret is missing", async () => {
    vi.stubEnv("CRON_SECRET", "");
    const response = await handler(new Request("https://example.com/api/cron/reminders", {
      headers: { Authorization: "Bearer test-cron-secret" },
    }));
    expect(response.status).toBe(401);
    expect(runDueDateReminders).not.toHaveBeenCalled();
  });

  it.each([0, 1])("runs an authenticated request and reports failures (%i)", async (failed) => {
    runDueDateReminders.mockResolvedValue({ emailSent: 1, pushSent: 1, failed });
    const response = await handler(new Request("https://example.com/api/cron/reminders", {
      headers: { Authorization: "Bearer test-cron-secret" },
    }));
    expect(response.status).toBe(failed ? 500 : 200);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(await response.json()).toEqual({ emailSent: 1, pushSent: 1, failed });
    expect(runDueDateReminders).toHaveBeenCalledTimes(1);
  });
});

it("does not send notifications for HEAD probes", () => {
  expect(HEAD().status).toBe(405);
  expect(runDueDateReminders).not.toHaveBeenCalled();
});

import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { fakeSmtp } from "./fakeSmtp";

describe("/api/send safe mode", () => {
  let sink: Awaited<ReturnType<typeof fakeSmtp>>;
  beforeAll(async () => {
    sink = await fakeSmtp({ rcpt: () => "250 OK" });
    process.env.SMTP_HOST = "127.0.0.1";
    process.env.SMTP_PORT = String(sink.port);
    process.env.SMTP_USER = "";
    process.env.TEST_RECIPIENT = "me@example.com";
    process.env.SMTP_FROM = "me@example.com";
    delete process.env.ALLOW_REAL_SEND;
  });
  afterAll(() => sink.close());

  it("redirects a founder-addressed email to TEST_RECIPIENT", async () => {
    const { POST } = await import("@/app/api/send/route");
    const res = await POST(new Request("http://x/api/send", { method: "POST", body: JSON.stringify({ to: "founder@startup.in", subject: "Hi", body: "Hello there" }) }));
    const json = await res.json();
    expect(res.status).toBe(200);
    expect(json.deliveredTo).toBe("me@example.com");
    expect(json.safeMode).toBe(true);
    expect(sink.received).toHaveLength(1);
    expect(sink.received[0].to).toEqual(["me@example.com"]);
    expect(sink.received[0].to).not.toContain("founder@startup.in");
    expect(sink.received[0].data).toMatch(/founder@startup\.in/);
  });

  it("rejects empty emails", async () => {
    const { POST } = await import("@/app/api/send/route");
    const res = await POST(new Request("http://x/api/send", { method: "POST", body: JSON.stringify({ to: "a@b.c" }) }));
    expect(res.status).toBe(400);
  });
});

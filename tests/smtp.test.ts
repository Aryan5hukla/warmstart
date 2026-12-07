import { afterAll, beforeAll, describe, expect, it } from "vitest";
import nodemailer from "nodemailer";
import { smtpProbe, verdict } from "@/lib/server/emailFinder";
import { fakeSmtp } from "./fakeSmtp";

describe("SMTP reply classification", () => {
  it("separates mailbox answers from IP blocks", () => {
    expect(verdict({ code: 250, text: "250 2.1.5 OK" })).toBe("accepted");
    expect(verdict({ code: 550, text: "550-5.1.1 The email account that you tried to reach does not exist." })).toBe("rejected");
    expect(verdict({ code: 550, text: "550 5.4.1 Recipient address rejected: Access denied." })).toBe("rejected");
    expect(verdict({ code: 550, text: "550 5.7.1 Service unavailable, Client host [1.2.3.4] blocked using Spamhaus." })).toBe("blocked");
    expect(verdict({ code: 554, text: "554 5.7.1 Mail rejected due to antispam policy" })).toBe("blocked");
    expect(verdict({ code: 451, text: "451 4.7.1 Greylisted, try again later" })).toBe("unknown");
    expect(verdict(null)).toBe("unknown");
  });
});

describe("SMTP probe against a fake mail server", () => {
  let srv: Awaited<ReturnType<typeof fakeSmtp>>;
  beforeAll(async () => {
    srv = await fakeSmtp({ rcpt: (a) => (a === "vivek@acme.test" ? "250 2.1.5 OK" : "550 5.1.1 User unknown") });
  });
  afterAll(() => srv.close());

  it("asks RCPT for each address in one session and never sends DATA", async () => {
    // smtpProbe connects to port 25; point it at the fake server through a local port override
    const net = await import("node:net");
    const orig = net.default.connect;
    (net.default as unknown as { connect: unknown }).connect = ((port: number, host: string) => orig(srv.port, "127.0.0.1")) as typeof orig;
    try {
      const r = await smtpProbe("fake", ["random123@acme.test", "vivek@acme.test", "vivek.r@acme.test"]);
      expect(r["vivek@acme.test"]?.code).toBe(250);
      expect(r["random123@acme.test"]?.code).toBe(550);
      expect(verdict(r["vivek.r@acme.test"])).toBe("rejected");
      expect(srv.received).toHaveLength(0);
    } finally {
      (net.default as unknown as { connect: unknown }).connect = orig;
    }
  });

  it("nodemailer test-send path delivers to the configured inbox", async () => {
    const t = nodemailer.createTransport({ host: "127.0.0.1", port: srv.port, secure: false, ignoreTLS: true });
    const sink = await fakeSmtp({ rcpt: () => "250 OK" });
    const t2 = nodemailer.createTransport({ host: "127.0.0.1", port: sink.port, secure: false, ignoreTLS: true });
    await t2.sendMail({ from: "me@example.com", to: "me@example.com", subject: "[TEST → vivek@acme.test] Hello", text: "Body" });
    expect(sink.received[0].to).toEqual(["me@example.com"]);
    expect(sink.received[0].data).toMatch(/TEST/);
    sink.close();
    t.close();
  });
});

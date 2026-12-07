import { afterAll, beforeAll, describe, expect, it } from "vitest";
import http from "node:http";

describe("/api/polish (local open-source model via Ollama)", () => {
  let server: http.Server;
  let lastPrompt = "";
  beforeAll(async () => {
    server = http.createServer((req, res) => {
      let b = "";
      req.on("data", (c) => (b += c));
      req.on("end", () => {
        if (req.url === "/api/generate") {
          lastPrompt = JSON.parse(b).prompt;
          res.end(JSON.stringify({ response: "  Hi Vivek,\n\nPolished body.\n\nThanks,\nAryan  " }));
        } else res.end("{}");
      });
    });
    await new Promise<void>((r) => server.listen(0, "127.0.0.1", () => r()));
    process.env.OLLAMA_URL = `http://127.0.0.1:${(server.address() as { port: number }).port}`;
  });
  afterAll(() => server.close());

  it("sends facts + no-new-facts rule and returns the trimmed body", async () => {
    const { POST } = await import("@/app/api/polish/route");
    const res = await POST(new Request("http://x", { method: "POST", body: JSON.stringify({ body: "Hi Vivek, draft", facts: ["You used Sarvam AI"] }) }));
    const j = await res.json();
    expect(res.status).toBe(200);
    expect(j.body.startsWith("Hi Vivek")).toBe(true);
    expect(lastPrompt).toMatch(/Do NOT add any fact/);
    expect(lastPrompt).toMatch(/You used Sarvam AI/);
  });

  it("returns 501 when no model is configured", async () => {
    const saved = process.env.OLLAMA_URL;
    delete process.env.OLLAMA_URL;
    const { POST } = await import("@/app/api/polish/route");
    const res = await POST(new Request("http://x", { method: "POST", body: JSON.stringify({ body: "x" }) }));
    expect(res.status).toBe(501);
    process.env.OLLAMA_URL = saved;
  });
});

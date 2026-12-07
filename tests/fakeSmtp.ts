import net from "node:net";

/** Minimal SMTP server for tests. `mailboxes` decides RCPT replies; captures DATA. */
export function fakeSmtp(opts: { rcpt: (addr: string) => string; port?: number }) {
  const received: { from: string; to: string[]; data: string }[] = [];
  const server = net.createServer((sock) => {
    let from = "";
    let to: string[] = [];
    let inData = false;
    let data = "";
    let buf = "";
    sock.write("220 fake.test ESMTP\r\n");
    sock.on("data", (chunk) => {
      buf += chunk.toString();
      let idx: number;
      while ((idx = buf.indexOf("\r\n")) >= 0) {
        const line = buf.slice(0, idx);
        buf = buf.slice(idx + 2);
        if (inData) {
          if (line === ".") {
            inData = false;
            received.push({ from, to, data });
            sock.write("250 2.0.0 queued\r\n");
          } else data += line + "\n";
          continue;
        }
        const up = line.toUpperCase();
        if (up.startsWith("EHLO") || up.startsWith("HELO")) sock.write("250-fake.test\r\n250 OK\r\n");
        else if (up.startsWith("MAIL FROM")) { from = line.slice(10); to = []; sock.write("250 2.1.0 OK\r\n"); }
        else if (up.startsWith("RCPT TO")) {
          const addr = line.replace(/^RCPT TO:\s*<?/i, "").replace(/>.*$/, "");
          const reply = opts.rcpt(addr);
          if (reply.startsWith("250")) to.push(addr);
          sock.write(reply + "\r\n");
        } else if (up === "DATA") { inData = true; data = ""; sock.write("354 go ahead\r\n"); }
        else if (up === "QUIT") { sock.write("221 bye\r\n"); sock.end(); }
        else if (up === "RSET" || up === "NOOP") sock.write("250 OK\r\n");
        else sock.write("502 5.5.2 not implemented\r\n");
      }
    });
    sock.on("error", () => {});
  });
  return new Promise<{ port: number; received: typeof received; close: () => void }>((resolve) => {
    server.listen(opts.port ?? 0, "127.0.0.1", () => {
      const port = (server.address() as net.AddressInfo).port;
      resolve({ port, received, close: () => server.close() });
    });
  });
}

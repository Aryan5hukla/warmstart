export function smtpConfig() {
  const host = process.env.SMTP_HOST;
  const port = Number(process.env.SMTP_PORT || 587);
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;
  const testRecipient = process.env.TEST_RECIPIENT || user;
  const from = process.env.SMTP_FROM || user || testRecipient;
  const allowRealSend = process.env.ALLOW_REAL_SEND === "true";
  return {
    host, port, user, pass, testRecipient, from, allowRealSend,
    configured: Boolean(host && (testRecipient || allowRealSend)),
  };
}

export function ollamaConfig() {
  return { url: process.env.OLLAMA_URL || "", model: process.env.OLLAMA_MODEL || "llama3.2:3b" };
}

export function maskEmail(e?: string | null) {
  if (!e) return null;
  const [l, d] = e.split("@");
  return `${l.slice(0, 2)}${"•".repeat(Math.max(1, l.length - 2))}@${d}`;
}

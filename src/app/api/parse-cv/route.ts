import { NextResponse } from "next/server";
import { extractProfile } from "@/lib/extract";
import { STARTUP_NAMES, STARTUP_NAME_BY_ID } from "@/lib/data";

export const runtime = "nodejs";

const MAX_BYTES = 5 * 1024 * 1024;

async function fileToText(file: File): Promise<string> {
  const buf = new Uint8Array(await file.arrayBuffer());
  const name = file.name.toLowerCase();
  if (name.endsWith(".pdf") || file.type === "application/pdf") {
    const { extractText, getDocumentProxy } = await import("unpdf");
    const pdf = await getDocumentProxy(buf);
    const { text } = await extractText(pdf, { mergePages: true });
    return Array.isArray(text) ? text.join("\n") : text;
  }
  if (name.endsWith(".docx")) {
    const mammoth = await import("mammoth");
    const { value } = await mammoth.extractRawText({ buffer: Buffer.from(buf) });
    return value;
  }
  if (name.endsWith(".txt") || name.endsWith(".md") || file.type.startsWith("text/")) {
    return new TextDecoder().decode(buf);
  }
  throw new Error("Unsupported file type. Upload a PDF, DOCX or TXT.");
}

/** POST multipart (file) or JSON ({ text }) -> extracted profile. Nothing is stored server-side. */
export async function POST(req: Request) {
  try {
    let text = "";
    const ct = req.headers.get("content-type") ?? "";
    if (ct.includes("multipart/form-data")) {
      const form = await req.formData();
      const file = form.get("file");
      if (!(file instanceof File)) return NextResponse.json({ error: "No file uploaded." }, { status: 400 });
      if (file.size > MAX_BYTES) return NextResponse.json({ error: "File is larger than 5 MB." }, { status: 413 });
      text = await fileToText(file);
    } else {
      const body = await req.json().catch(() => ({}));
      text = String(body.text ?? "");
    }
    if (text.trim().length < 40) {
      return NextResponse.json({ error: "Couldn't read enough text. If your PDF is a scanned image, paste the text instead." }, { status: 422 });
    }
    const profile = extractProfile(text, { startupNames: STARTUP_NAMES, startupNameById: STARTUP_NAME_BY_ID });
    return NextResponse.json({ profile, chars: text.length });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message || "Failed to parse CV." }, { status: 400 });
  }
}

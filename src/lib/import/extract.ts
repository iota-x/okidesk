import "server-only";
import { extractText, getDocumentProxy } from "unpdf";
import mammoth from "mammoth";

export const MAX_TEXT_CHARS = 200_000;

export type Extracted = { text: string; how: "pdf" | "docx" | "text" | "image" | "none" };

const isPdf = (name: string, mime: string) => mime === "application/pdf" || /\.pdf$/i.test(name);
const isDocx = (name: string, mime: string) => /officedocument\.wordprocessingml/.test(mime) || /\.docx$/i.test(name);
const isText = (name: string, mime: string) => mime.startsWith("text/") || /\.(txt|md|markdown|csv|tsv|rtf|ics|json)$/i.test(name);
export const isImage = (name: string, mime: string) => mime.startsWith("image/") || /\.(png|jpe?g|webp|heic|gif)$/i.test(name);

const tidy = (s: string) =>
  s
    .replace(/\u0000/g, "")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim()
    .slice(0, MAX_TEXT_CHARS);

/**
 * Pull readable text out of an uploaded file for search and AI. Never throws:
 * an unreadable or scanned file gives { text: "", how: "none" } and the caller says so.
 */
export async function extractFileText(buf: Buffer, name: string, mime: string): Promise<Extracted> {
  try {
    if (isPdf(name, mime)) {
      const pdf = await getDocumentProxy(new Uint8Array(buf));
      const { text } = await extractText(pdf, { mergePages: true });
      return { text: tidy(text), how: "pdf" };
    }
    if (isDocx(name, mime)) {
      const { value } = await mammoth.extractRawText({ buffer: buf });
      return { text: tidy(value), how: "docx" };
    }
    if (isText(name, mime)) return { text: tidy(buf.toString("utf8")), how: "text" };
  } catch {
    /* fall through: unreadable file */
  }
  return { text: "", how: "none" };
}

/** Read the words in a photo (screenshot of a syllabus, photo of a timetable) with Gemini vision. */
export async function extractImageText(buf: Buffer, mime: string): Promise<string> {
  const { generateText } = await import("ai");
  const { withModelFallback } = await import("@/lib/ai/model");
  const { text } = await withModelFallback((m) =>
    generateText({ maxRetries: 0,
      model: m,
      messages: [
        {
          role: "user",
          content: [
            { type: "text", text: "Transcribe all the text in this image exactly as written, keeping line breaks. Do not add, summarise or explain anything. If there is no text, reply with nothing." },
            { type: "image", image: new Uint8Array(buf), mediaType: mime.startsWith("image/") ? mime : "image/jpeg" },
          ],
        },
      ],
    }),
  );
  return tidy(text);
}

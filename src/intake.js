import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
import { scan } from "../priv/DocumentReader/read-document.js";
import { check, fields, uid, sha } from "./domain.js";
import { encode, now } from "./workspace.js";
export async function ingest(file, deal, kind, rights, notify, signal) {
  check(
    rights && file.size > 0 && file.size <= 15 * 1024 ** 2,
    "Confirm rights and use a nonempty file up to 15 MiB",
  );
  const buffer = await file.arrayBuffer(),
    b = new Uint8Array(buffer);
  const type =
    b[0] === 255 && b[1] === 216 && /\.jpe?g$/i.test(file.name)
      ? "image/jpeg"
      : b[0] === 137 && b[1] === 80 && /\.png$/i.test(file.name)
        ? "image/png"
        : new TextDecoder().decode(b.slice(0, 5)) === "%PDF-" &&
            /\.pdf$/i.test(file.name)
          ? "application/pdf"
          : "";
  check(type, "File signature does not match PDF, JPEG or PNG");
  let native = [];
  if (type === "application/pdf") {
    notify("Indexing native text…");
    const task = getDocument({
      data: new Uint8Array(buffer.slice(0)),
      isEvalSupported: false,
      useWasm: false,
      enableXfa: false,
      stopAtErrors: true,
    });
    const stop = () => task.destroy();
    signal.addEventListener("abort", stop, { once: true });
    try {
      const pdf = await task.promise;
      check(pdf.numPages <= 20, "Maximum 20 pages");
      for (let n = 1; n <= pdf.numPages; n++) {
        const page = await pdf.getPage(n);
        const text = (await page.getTextContent()).items
          .map((x) => (x.str || "") + (x.hasEOL ? "\n" : " "))
          .join("")
          .trim();
        check(text.length <= 100000, "Excessive page text");
        native.push(text);
        page.cleanup();
      }
    } finally {
      signal.removeEventListener("abort", stop);
      await task.destroy();
    }
  }
  const pages = await scan(file, notify, signal);
  pages.forEach((p, i) => {
    p.native = native[i] || "";
  });
  return {
    id: uid(),
    deal,
    type,
    rights,
    name: file.name,
    size: file.size,
    hash: await sha(buffer),
    data: encode(buffer),
    pages,
    status: "Pending",
    kind,
    at: now(),
    ...fields(pages),
  };
}

/** The download link is released after the browser has started saving; printing waits for the window to lay out. */
const RELEASE_URL_AFTER_MS = 2000;
const PRINT_AFTER_MS = 300;
/** Save a Blob as a file. */
export function downloadBlob(name: string, blob: Blob) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), RELEASE_URL_AFTER_MS);
}

/** Print a letter from a new window (the browser shapes Kannada and Hindi text correctly). False if popups are blocked. */
export function printLetter(body: string, lang: string): boolean {
  const w = window.open("", "_blank");
  if (!w) return false;
  const esc = body.replace(/&/g, "&amp;").replace(/</g, "&lt;");
  w.document.write(
    `<!doctype html><html lang="${lang}"><head><meta charset="utf-8"><title>Appeal letter</title><style>body{font:16px/1.7 "Noto Sans Kannada","Noto Sans Devanagari",system-ui,sans-serif;margin:48px;white-space:pre-wrap;color:#121212}@page{margin:20mm}</style></head><body>${esc}</body></html>`,
  );
  w.document.close();
  w.focus();
  setTimeout(() => w.print(), PRINT_AFTER_MS);
  return true;
}

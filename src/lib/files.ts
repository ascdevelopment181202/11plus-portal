/** Shared by the server and the browser: which files the library accepts, and how to describe them. */

export const MAX_FILE_BYTES = 25 * 1024 * 1024;

const TYPES: Record<string, { mime: string; label: string }> = {
  pdf: { mime: "application/pdf", label: "PDF" },
  doc: { mime: "application/msword", label: "Word" },
  docx: { mime: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", label: "Word" },
  xls: { mime: "application/vnd.ms-excel", label: "Excel" },
  xlsx: { mime: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", label: "Excel" },
  ppt: { mime: "application/vnd.ms-powerpoint", label: "PowerPoint" },
  pptx: { mime: "application/vnd.openxmlformats-officedocument.presentationml.presentation", label: "PowerPoint" },
  png: { mime: "image/png", label: "Picture" },
  jpg: { mime: "image/jpeg", label: "Picture" },
  jpeg: { mime: "image/jpeg", label: "Picture" },
  txt: { mime: "text/plain", label: "Text" },
};

export const ACCEPTED_EXTENSIONS = Object.keys(TYPES).map((ext) => `.${ext}`).join(",");

const extension = (fileName: string) => fileName.split(".").pop()?.toLowerCase() ?? "";

/** The file type decided from the file's name, or null if the library does not take it. */
export const mimeFor = (fileName: string): string | null => TYPES[extension(fileName)]?.mime ?? null;

/** "PDF", "Word" and so on, for showing next to a file. */
export const typeLabel = (fileName: string): string => TYPES[extension(fileName)]?.label ?? "File";

/** "340 KB", "2.1 MB". */
export function sizeLabel(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/** A sensible title from a file name: "times-tables_sheet.pdf" becomes "Times tables sheet". */
export function titleFromFileName(fileName: string): string {
  const base = fileName.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " ").replace(/\s+/g, " ").trim();
  return base ? base[0].toUpperCase() + base.slice(1) : "Untitled";
}

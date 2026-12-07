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

const VIDEO_TYPES: Record<string, { mime: string; label: string }> = {
  mp4: { mime: "video/mp4", label: "Video" },
  m4v: { mime: "video/mp4", label: "Video" },
  mov: { mime: "video/quicktime", label: "Video" },
  webm: { mime: "video/webm", label: "Video" },
};

export type ResourceKind = "document" | "video";

/**
 * The largest video the current hosting plan accepts. This is a hosting ceiling, not a portal
 * decision: it is lifted when a dedicated video host is connected (see PLAN.md).
 */
export const MAX_VIDEO_BYTES = 50 * 1024 * 1024;

/** What each kind of library item is called on screen, and where its screens live. */
export const KINDS = {
  document: { one: "worksheet", many: "worksheets", base: "/tutor/assignments", bucket: "library", folder: "documents", maxBytes: MAX_FILE_BYTES, accepts: "PDF, Word, Excel, PowerPoint, a picture or a text file" },
  video: { one: "video", many: "videos", base: "/tutor/videos", bucket: "videos", folder: "videos", maxBytes: MAX_VIDEO_BYTES, accepts: "an MP4, MOV or WebM video" },
} as const;

export const acceptedExtensions = (kind: ResourceKind) => Object.keys(kind === "video" ? VIDEO_TYPES : TYPES).map((ext) => `.${ext}`).join(",");

export const ACCEPTED_EXTENSIONS = Object.keys(TYPES).map((ext) => `.${ext}`).join(",");

const extension = (fileName: string) => fileName.split(".").pop()?.toLowerCase() ?? "";

/** The file type decided from the file's name, or null if the library does not take it. */
export const mimeFor = (fileName: string, kind: ResourceKind = "document"): string | null => (kind === "video" ? VIDEO_TYPES : TYPES)[extension(fileName)]?.mime ?? null;

/** "PDF", "Word" and so on, for showing next to a file. */
export const typeLabel = (fileName: string): string => (TYPES[extension(fileName)] ?? VIDEO_TYPES[extension(fileName)])?.label ?? "File";

/** "2 min 35 s", "45 s". */
export function durationLabel(seconds: number): string {
  const whole = Math.max(1, Math.round(seconds));
  const minutes = Math.floor(whole / 60);
  const rest = whole % 60;
  return minutes === 0 ? `${rest} s` : rest === 0 ? `${minutes} min` : `${minutes} min ${rest} s`;
}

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

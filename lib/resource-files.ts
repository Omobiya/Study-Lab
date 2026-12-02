export const RESOURCE_STORAGE_BUCKET = "studyhub-resources";
export const MAX_RESOURCE_FILE_SIZE_BYTES = 25 * 1024 * 1024;

export type UploadedResourceKind = "PDF" | "DOC" | "PPT";

type ResourceUploadFormat = {
  extension: string;
  kind: UploadedResourceKind;
  contentType: string;
};

const uploadFormats: Record<string, ResourceUploadFormat> = {
  pdf: { extension: "pdf", kind: "PDF", contentType: "application/pdf" },
  docx: {
    extension: "docx",
    kind: "DOC",
    contentType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  },
  txt: { extension: "txt", kind: "DOC", contentType: "text/plain" },
  pptx: {
    extension: "pptx",
    kind: "PPT",
    contentType: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  },
};

export function getResourceUploadFormat(fileName: string) {
  const extension = /\.([a-z0-9]+)$/i.exec(fileName)?.[1]?.toLowerCase();
  return extension ? uploadFormats[extension] ?? null : null;
}

export function isResourceFileSizeValid(value: unknown): value is number {
  return typeof value === "number" &&
    Number.isSafeInteger(value) &&
    value >= 1 &&
    value <= MAX_RESOURCE_FILE_SIZE_BYTES;
}

export function normalizeResourceTags(value: unknown): string[] | null {
  if (!Array.isArray(value) || value.length > 5) return null;
  if (value.some((tag) => typeof tag !== "string" || tag.trim().length > 32)) return null;
  return [...new Set(value.map((tag) => (tag as string).trim()).filter(Boolean))];
}

import {
  PROJECT_MEDIA_MAX_BYTES,
  projectMediaMimeByExtension,
  projectMediaMimeTypes,
  type ProjectMediaMimeType,
  type ProjectMediaSlot,
} from "./config";

const uuidPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const safeFilenamePattern = /^[^\u0000-\u001f\u007f\\/]+$/;

export type MediaUploadRequest = {
  projectId: string;
  requestId: string;
  filename: string;
  mimeType: string;
  byteSize: number;
  slot: ProjectMediaSlot;
};

export type ValidatedMediaUpload = MediaUploadRequest & {
  extension: keyof typeof projectMediaMimeByExtension;
  mimeType: ProjectMediaMimeType;
};

export type MediaValidationResult =
  | { ok: true; value: ValidatedMediaUpload }
  | { ok: false; code: string; message: string };

function error(code: string, message: string): MediaValidationResult {
  return { ok: false, code, message };
}

export function isUuid(value: unknown): value is string {
  return typeof value === "string" && uuidPattern.test(value);
}

export function validateMediaUploadRequest(
  input: unknown,
): MediaValidationResult {
  if (!input || typeof input !== "object") {
    return error("invalid_request", "Enter a valid image selection.");
  }

  const record = input as Record<string, unknown>;
  if (!isUuid(record.projectId) || !isUuid(record.requestId)) {
    return error("invalid_project", "The project or upload request is invalid.");
  }
  if (record.slot !== "cover" && record.slot !== "thumbnail") {
    return error("invalid_slot", "Select a supported project image position.");
  }
  if (
    typeof record.filename !== "string" ||
    record.filename.length < 1 ||
    record.filename.length > 255 ||
    !safeFilenamePattern.test(record.filename)
  ) {
    return error("invalid_filename", "Choose an image with a valid filename.");
  }
  if (
    typeof record.byteSize !== "number" ||
    !Number.isSafeInteger(record.byteSize) ||
    record.byteSize < 1
  ) {
    return error("invalid_size", "The selected image size is invalid.");
  }
  if (record.byteSize > PROJECT_MEDIA_MAX_BYTES) {
    return error("file_too_large", "Images must be 8 MiB or smaller.");
  }
  if (
    typeof record.mimeType !== "string" ||
    !projectMediaMimeTypes.includes(record.mimeType as ProjectMediaMimeType)
  ) {
    return error(
      "unsupported_type",
      "Use a JPEG, PNG, WebP, or AVIF image.",
    );
  }

  const extension = record.filename.split(".").pop()?.toLowerCase();
  if (!extension || !(extension in projectMediaMimeByExtension)) {
    return error(
      "unsupported_extension",
      "Use a .jpg, .jpeg, .png, .webp, or .avif image.",
    );
  }
  const expectedMime =
    projectMediaMimeByExtension[
      extension as keyof typeof projectMediaMimeByExtension
    ];
  if (record.mimeType !== expectedMime) {
    return error(
      "type_mismatch",
      "The filename extension and image type do not match.",
    );
  }

  return {
    ok: true,
    value: {
      projectId: record.projectId,
      requestId: record.requestId,
      filename: record.filename,
      mimeType: expectedMime,
      byteSize: record.byteSize,
      slot: record.slot,
      extension: extension as keyof typeof projectMediaMimeByExtension,
    },
  };
}

export function extensionForMime(mimeType: ProjectMediaMimeType) {
  return mimeType === "image/jpeg" ? "jpg" : mimeType.slice("image/".length);
}

export function isRetryableMediaStatus(status: string) {
  return [
    "initialized",
    "uploaded",
    "processing",
    "sanitized",
    "promoting",
    "retryable_failure",
  ].includes(status);
}

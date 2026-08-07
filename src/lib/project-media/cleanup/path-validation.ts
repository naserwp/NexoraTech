const uuidV4 =
  "[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}";
const uploadIdPattern = new RegExp(`^${uuidV4}$`);
const sourcePathPattern = new RegExp(
  `^pending/(${uuidV4})/${uuidV4}\\.(?:jpg|png|webp|avif)$`,
);
const sanitizedPathPattern = new RegExp(
  `^pending/(${uuidV4})/${uuidV4}\\.webp$`,
);

export type CleanupTarget = {
  uploadId: string;
  leaseToken: string;
  sourcePath: string;
  sanitizedPath: string;
  attemptNumber: number;
  lifecycleCategory: string;
};

const lifecycleCategories = new Set([
  "cleanup_pending",
  "terminal_failure",
  "expired",
  "initialized",
  "uploaded",
  "sanitized",
  "retryable_failure",
  "processing",
  "promoting",
]);

export function parseCleanupTarget(value: unknown): CleanupTarget | null {
  if (!value || typeof value !== "object") return null;
  const row = value as Record<string, unknown>;
  const uploadId = row.upload_id;
  const leaseToken = row.lease_token;
  const sourcePath = row.private_source_path;
  const sanitizedPath = row.private_sanitized_path;
  const attemptNumber = row.attempt_number;
  const lifecycleCategory = row.lifecycle_category;

  if (
    typeof uploadId !== "string" ||
    typeof leaseToken !== "string" ||
    typeof sourcePath !== "string" ||
    typeof sanitizedPath !== "string" ||
    typeof attemptNumber !== "number" ||
    typeof lifecycleCategory !== "string" ||
    !uploadIdPattern.test(uploadId) ||
    !uploadIdPattern.test(leaseToken) ||
    !Number.isInteger(attemptNumber) ||
    attemptNumber < 1 ||
    attemptNumber > 5 ||
    !lifecycleCategories.has(lifecycleCategory)
  ) {
    return null;
  }

  const source = sourcePath.match(sourcePathPattern);
  const sanitized = sanitizedPath.match(sanitizedPathPattern);
  if (
    !source ||
    !sanitized ||
    source[1] !== uploadId ||
    sanitized[1] !== uploadId ||
    sourcePath === sanitizedPath
  ) {
    return null;
  }

  return {
    uploadId,
    leaseToken,
    sourcePath,
    sanitizedPath,
    attemptNumber,
    lifecycleCategory,
  };
}

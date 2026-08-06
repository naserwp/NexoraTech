import "server-only";

import { createHash, randomUUID } from "node:crypto";
import sharp from "sharp";
import type { SupabaseClient } from "@supabase/supabase-js";
import { revalidatePath } from "next/cache";
import {
  createPrivateMediaPaths,
  createProjectMediaBinding,
  createPublicMediaPath,
  parseProjectMediaBinding,
} from "./binding";
import {
  PROJECT_MEDIA_MAX_BYTES,
  PROJECT_MEDIA_MAX_EDGE,
  PROJECT_MEDIA_MAX_PIXELS,
  PROJECT_MEDIA_PRIVATE_BUCKET,
  PROJECT_MEDIA_PUBLIC_BUCKET,
  projectMediaMimeByExtension,
  type ProjectMediaMimeType,
  type ProjectMediaSlot,
} from "./config";
import {
  extensionForMime,
  isRetryableMediaStatus,
  isUuid,
  validateMediaUploadRequest,
} from "./validation";

type DatabaseClient = SupabaseClient;

type UploadSession = {
  id: string;
  requested_by: string;
  idempotency_key: string;
  status: string;
  private_source_path: string;
  private_sanitized_path: string;
  verified_source_mime_type: string | null;
  verified_source_byte_size: number | null;
  final_mime_type: string | null;
  final_byte_size: number | null;
  width: number | null;
  height: number | null;
  sanitized_sha256: string | null;
  intended_public_path: string | null;
  media_asset_id: string | null;
  error_code: string | null;
  processing_lease_expires_at: string | null;
  expires_at: string;
  created_at: string;
  updated_at: string;
  completed_at: string | null;
};

export type SafeMediaAsset = {
  id: string;
  altText: string;
  mimeType: string;
  byteSize: number;
  width: number;
  height: number;
  publicUrl: string;
};

export type MediaServiceResult<T> =
  | { ok: true; value: T }
  | {
      ok: false;
      status: number;
      code: string;
      message: string;
      retryable?: boolean;
    };

const sessionColumns =
  "id, requested_by, idempotency_key, status, private_source_path, private_sanitized_path, verified_source_mime_type, verified_source_byte_size, final_mime_type, final_byte_size, width, height, sanitized_sha256, intended_public_path, media_asset_id, error_code, processing_lease_expires_at, expires_at, created_at, updated_at, completed_at";
const mediaColumns =
  "id, storage_bucket, storage_path, alt_text, mime_type, byte_size, width, height, visibility, publication_status, content_sha256";

function failure(
  status: number,
  code: string,
  message: string,
  retryable = false,
): MediaServiceResult<never> {
  return { ok: false, status, code, message, retryable };
}

function trustedPublicUrl(supabase: DatabaseClient, path: string) {
  return supabase.storage
    .from(PROJECT_MEDIA_PUBLIC_BUCKET)
    .getPublicUrl(path).data.publicUrl;
}

function safeAsset(
  supabase: DatabaseClient,
  media: Record<string, unknown>,
): SafeMediaAsset {
  return {
    id: String(media.id),
    altText: String(media.alt_text ?? "Project image"),
    mimeType: String(media.mime_type),
    byteSize: Number(media.byte_size),
    width: Number(media.width),
    height: Number(media.height),
    publicUrl: trustedPublicUrl(supabase, String(media.storage_path)),
  };
}

async function recordAudit(
  supabase: DatabaseClient,
  input: {
    actorId: string;
    action: string;
    uploadId: string;
    mediaId?: string;
    status: string;
    requestId?: string;
    sha256?: string;
  },
) {
  await supabase.from("audit_logs").insert({
    actor_id: input.actorId,
    action: input.action,
    table_name: "project_media_uploads",
    record_id: input.uploadId,
    old_data: null,
    new_data: {
      status: input.status,
      media_id: input.mediaId ?? null,
      sha256: input.sha256 ?? null,
    },
    request_id: input.requestId ?? null,
  });
}

async function loadSession(supabase: DatabaseClient, id: string) {
  const { data, error } = await supabase
    .from("project_media_uploads")
    .select(sessionColumns)
    .eq("id", id)
    .maybeSingle();
  return error || !data ? null : (data as UploadSession);
}

async function transitionSession(
  supabase: DatabaseClient,
  session: UploadSession,
  values: Record<string, unknown>,
) {
  const { data, error } = await supabase
    .from("project_media_uploads")
    .update(values)
    .eq("id", session.id)
    .eq("status", session.status)
    .eq("updated_at", session.updated_at)
    .select(sessionColumns)
    .maybeSingle();
  return error || !data ? null : (data as UploadSession);
}

async function markFailure(
  supabase: DatabaseClient,
  session: UploadSession,
  input: {
    status: "retryable_failure" | "terminal_failure" | "expired";
    errorCode: string;
  },
) {
  return transitionSession(supabase, session, {
    status: input.status,
    error_code: input.errorCode,
    processing_lease_expires_at: null,
  });
}

function sourceMimeFromPath(path: string): ProjectMediaMimeType | null {
  const extension = path.split(".").pop()?.toLowerCase();
  if (!extension || !(extension in projectMediaMimeByExtension)) return null;
  return projectMediaMimeByExtension[
    extension as keyof typeof projectMediaMimeByExtension
  ];
}

async function createSignedUpload(
  supabase: DatabaseClient,
  session: UploadSession,
) {
  const { data, error } = await supabase.storage
    .from(PROJECT_MEDIA_PRIVATE_BUCKET)
    .createSignedUploadUrl(session.private_source_path, { upsert: false });
  if (error || !data?.token) return null;
  return { path: session.private_source_path, token: data.token };
}

export async function createProjectMediaUploadSession(input: {
  body: unknown;
  userId: string;
  supabase: DatabaseClient;
}): Promise<
  MediaServiceResult<{
    sessionId: string;
    upload: { path: string; token: string } | null;
    resumeCompletion: boolean;
    expiresAt: string;
  }>
> {
  const validated = validateMediaUploadRequest(input.body);
  if (!validated.ok) {
    return failure(400, validated.code, validated.message);
  }

  const request = validated.value;
  const { data: project, error: projectError } = await input.supabase
    .from("projects")
    .select("id")
    .eq("id", request.projectId)
    .maybeSingle();
  if (projectError || !project) {
    return failure(404, "project_not_found", "The project was not found.");
  }

  const idempotencyKey = createProjectMediaBinding(request);
  const { data: existing } = await input.supabase
    .from("project_media_uploads")
    .select(sessionColumns)
    .eq("requested_by", input.userId)
    .eq("idempotency_key", idempotencyKey)
    .maybeSingle();

  let session = existing as UploadSession | null;
  if (session) {
    if (
      !["initialized", "uploaded", "sanitized", "retryable_failure"].includes(
        session.status,
      )
    ) {
      return failure(
        409,
        "session_not_retryable",
        "This upload request can no longer be retried.",
      );
    }
  } else {
    const sessionId = randomUUID();
    const paths = createPrivateMediaPaths({
      sessionId,
      sourceObjectId: randomUUID(),
      sanitizedObjectId: randomUUID(),
      sourceExtension: extensionForMime(request.mimeType),
    });
    const { data, error } = await input.supabase
      .from("project_media_uploads")
      .insert({
        id: sessionId,
        requested_by: input.userId,
        idempotency_key: idempotencyKey,
        private_source_path: paths.sourcePath,
        private_sanitized_path: paths.sanitizedPath,
      })
      .select(sessionColumns)
      .single();
    if (error || !data) {
      return failure(
        409,
        "session_conflict",
        "The upload session could not be created safely.",
        true,
      );
    }
    session = data as UploadSession;
  }

  const resumeCompletion =
    session.status === "uploaded" ||
    session.status === "sanitized" ||
    (session.status === "retryable_failure" &&
      session.error_code !== "upload_missing" &&
      session.error_code !== "storage_unavailable");
  const upload = resumeCompletion
    ? null
    : await createSignedUpload(input.supabase, session);
  if (!resumeCompletion && !upload) {
    if (session.status === "initialized") {
      await markFailure(input.supabase, session, {
        status: "retryable_failure",
        errorCode: "storage_unavailable",
      });
    }
    return failure(
      503,
      "storage_unavailable",
      "Secure upload authorization is temporarily unavailable.",
      true,
    );
  }

  await recordAudit(input.supabase, {
    actorId: input.userId,
    action: "media.upload.initialize",
    uploadId: session.id,
    status: session.status,
    requestId: request.requestId,
  });

  return {
    ok: true,
    value: {
      sessionId: session.id,
      upload,
      resumeCompletion,
      expiresAt: session.expires_at,
    },
  };
}

async function downloadAndSanitize(
  supabase: DatabaseClient,
  session: UploadSession,
): Promise<
  | {
      ok: true;
      sourceMime: ProjectMediaMimeType;
      sourceSize: number;
      bytes: Buffer;
      width: number;
      height: number;
      sha256: string;
      publicPath: string;
    }
  | { ok: false; code: string; terminal: boolean; message: string }
> {
  const { data: source, error } = await supabase.storage
    .from(PROJECT_MEDIA_PRIVATE_BUCKET)
    .download(session.private_source_path);
  if (error || !source) {
    return {
      ok: false,
      code: "upload_missing",
      terminal: false,
      message: "The private upload was not found. Upload the image and retry.",
    };
  }

  const sourceBytes = Buffer.from(await source.arrayBuffer());
  if (
    sourceBytes.byteLength < 1 ||
    sourceBytes.byteLength > PROJECT_MEDIA_MAX_BYTES
  ) {
    return {
      ok: false,
      code: "source_size_invalid",
      terminal: true,
      message: "The stored image size is invalid.",
    };
  }

  const expectedMime = sourceMimeFromPath(session.private_source_path);
  try {
    const image = sharp(sourceBytes, {
      failOn: "error",
      limitInputPixels: PROJECT_MEDIA_MAX_PIXELS,
    });
    const metadata = await image.metadata();
    const detectedMime =
      metadata.format === "jpeg"
        ? "image/jpeg"
        : metadata.format
          ? `image/${metadata.format}`
          : "";
    if (
      !expectedMime ||
      detectedMime !== expectedMime ||
      (source.type.startsWith("image/") && source.type !== expectedMime)
    ) {
      return {
        ok: false,
        code: "source_type_invalid",
        terminal: true,
        message: "The stored image content does not match its approved type.",
      };
    }
    if (
      !metadata.width ||
      !metadata.height ||
      metadata.width > PROJECT_MEDIA_MAX_EDGE ||
      metadata.height > PROJECT_MEDIA_MAX_EDGE
    ) {
      return {
        ok: false,
        code: "source_dimensions_invalid",
        terminal: true,
        message: "The image dimensions are unsupported.",
      };
    }
    if (metadata.width * metadata.height > PROJECT_MEDIA_MAX_PIXELS) {
      return {
        ok: false,
        code: "source_pixel_limit_exceeded",
        terminal: true,
        message: "The image contains too many pixels.",
      };
    }

    const output = await image
      .rotate()
      .webp({ quality: 82, effort: 4 })
      .toBuffer({ resolveWithObject: true });
    if (
      output.data.byteLength < 1 ||
      output.data.byteLength > PROJECT_MEDIA_MAX_BYTES ||
      output.info.width > PROJECT_MEDIA_MAX_EDGE ||
      output.info.height > PROJECT_MEDIA_MAX_EDGE
    ) {
      return {
        ok: false,
        code: "sanitization_failed",
        terminal: false,
        message: "The sanitized image could not meet the upload limits.",
      };
    }
    const sha256 = createHash("sha256").update(output.data).digest("hex");
    return {
      ok: true,
      sourceMime: expectedMime,
      sourceSize: sourceBytes.byteLength,
      bytes: output.data,
      width: output.info.width,
      height: output.info.height,
      sha256,
      publicPath: createPublicMediaPath(sha256),
    };
  } catch {
    return {
      ok: false,
      code: "source_decode_failed",
      terminal: true,
      message: "The stored file could not be decoded as a safe image.",
    };
  }
}

async function ensureStoredObject(input: {
  supabase: DatabaseClient;
  bucket: string;
  path: string;
  bytes: Buffer;
}) {
  const bucket = input.supabase.storage.from(input.bucket);
  const { error } = await bucket.upload(input.path, input.bytes, {
    contentType: "image/webp",
    cacheControl:
      input.bucket === PROJECT_MEDIA_PUBLIC_BUCKET ? "31536000" : "3600",
    upsert: false,
  });
  if (!error) return true;

  const { data: existing, error: downloadError } = await bucket.download(
    input.path,
  );
  if (downloadError || !existing) return false;
  const existingHash = createHash("sha256")
    .update(Buffer.from(await existing.arrayBuffer()))
    .digest("hex");
  const expectedHash = createHash("sha256").update(input.bytes).digest("hex");
  return existingHash === expectedHash;
}

async function findOrCreateMediaAsset(input: {
  supabase: DatabaseClient;
  userId: string;
  projectTitle: string;
  sha256: string;
  path: string;
  bytes: Buffer;
  width: number;
  height: number;
}) {
  const matchesExpectedAsset = (media: Record<string, unknown>) =>
    media.storage_bucket === PROJECT_MEDIA_PUBLIC_BUCKET &&
    media.storage_path === input.path &&
    media.mime_type === "image/webp" &&
    Number(media.byte_size) === input.bytes.byteLength &&
    Number(media.width) === input.width &&
    Number(media.height) === input.height &&
    media.content_sha256 === input.sha256;
  const existingQuery = () =>
    input.supabase
      .from("media_assets")
      .select(mediaColumns)
      .eq("content_sha256", input.sha256)
      .maybeSingle();
  const existing = await existingQuery();
  if (existing.data) {
    const media = existing.data as Record<string, unknown>;
    return matchesExpectedAsset(media) ? media : null;
  }

  const { data, error } = await input.supabase
    .from("media_assets")
    .insert({
      storage_bucket: PROJECT_MEDIA_PUBLIC_BUCKET,
      storage_path: input.path,
      alt_text: `${input.projectTitle} project image`,
      mime_type: "image/webp",
      byte_size: input.bytes.byteLength,
      width: input.width,
      height: input.height,
      visibility: "public",
      publication_status: "published",
      uploaded_by: input.userId,
      content_sha256: input.sha256,
    })
    .select(mediaColumns)
    .single();
  if (!error && data) return data as Record<string, unknown>;
  if (error?.code === "23505") {
    const duplicate = await existingQuery();
    const media = duplicate.data as Record<string, unknown> | null;
    return media && matchesExpectedAsset(media) ? media : null;
  }
  return null;
}

async function getCompletedAsset(
  supabase: DatabaseClient,
  session: UploadSession,
) {
  if (!session.media_asset_id) return null;
  const { data } = await supabase
    .from("media_assets")
    .select(mediaColumns)
    .eq("id", session.media_asset_id)
    .maybeSingle();
  return data ? safeAsset(supabase, data) : null;
}

export async function completeProjectMediaUpload(input: {
  sessionId: string;
  userId: string;
  supabase: DatabaseClient;
}): Promise<
  MediaServiceResult<{
    sessionId: string;
    lifecycleStatus: string;
    media: SafeMediaAsset;
    slot: ProjectMediaSlot;
    cleanupPending: boolean;
  }>
> {
  if (!isUuid(input.sessionId)) {
    return failure(400, "invalid_session", "The upload session is invalid.");
  }
  let session = await loadSession(input.supabase, input.sessionId);
  if (!session || session.requested_by !== input.userId) {
    return failure(404, "session_not_found", "The upload session was not found.");
  }
  const binding = parseProjectMediaBinding(session.idempotency_key);
  if (!binding) {
    return failure(409, "invalid_binding", "The upload session is not usable.");
  }

  const { data: project, error: projectError } = await input.supabase
    .from("projects")
    .select("id, title, slug")
    .eq("id", binding.projectId)
    .maybeSingle();
  if (projectError || !project) {
    return failure(404, "project_not_found", "The project was not found.");
  }

  if (session.status === "completed" || session.status === "cleanup_pending") {
    const media = await getCompletedAsset(input.supabase, session);
    if (!media) {
      return failure(
        409,
        "database_conflict",
        "The completed media record is unavailable.",
        true,
      );
    }
    await input.supabase
      .from("projects")
      .update({
        [binding.slot === "cover" ? "cover_media_id" : "thumbnail_media_id"]:
          media.id,
      })
      .eq("id", binding.projectId);
    return {
      ok: true,
      value: {
        sessionId: session.id,
        lifecycleStatus: session.status,
        media,
        slot: binding.slot,
        cleanupPending: session.status === "cleanup_pending",
      },
    };
  }
  if (session.status === "terminal_failure" || session.status === "expired") {
    return failure(
      409,
      "session_not_retryable",
      "This upload session cannot be retried.",
    );
  }
  if (new Date(session.expires_at).getTime() <= Date.now()) {
    await markFailure(input.supabase, session, {
      status: "expired",
      errorCode: "session_expired",
    });
    return failure(410, "session_expired", "The upload session has expired.");
  }

  if (session.status === "initialized") {
    const next = await transitionSession(input.supabase, session, {
      status: "uploaded",
      error_code: null,
      processing_lease_expires_at: null,
    });
    if (!next) {
      return failure(
        409,
        "transition_conflict",
        "The upload session changed. Refresh and retry.",
        true,
      );
    }
    session = next;
  }
  if (session.status === "retryable_failure") {
    const hasFinalMetadata =
      session.final_mime_type !== null &&
      session.final_byte_size !== null &&
      session.width !== null &&
      session.height !== null &&
      session.sanitized_sha256 !== null &&
      session.intended_public_path !== null;
    const next = await transitionSession(input.supabase, session, {
      status: hasFinalMetadata ? "sanitized" : "uploaded",
      error_code: null,
      processing_lease_expires_at: null,
    });
    if (!next) {
      return failure(
        409,
        "transition_conflict",
        "The upload session changed. Refresh and retry.",
        true,
      );
    }
    session = next;
  }

  let ownsProcessingLease = false;
  let sanitized:
    | Awaited<ReturnType<typeof downloadAndSanitize>>
    | {
        ok: true;
        sourceMime: ProjectMediaMimeType;
        sourceSize: number;
        bytes: Buffer;
        width: number;
        height: number;
        sha256: string;
        publicPath: string;
      };

  if (
    session.status === "uploaded" ||
    session.status === "processing" ||
    !session.sanitized_sha256
  ) {
    if (session.status === "uploaded") {
      const claimed = await transitionSession(input.supabase, session, {
        status: "processing",
        error_code: null,
        processing_lease_expires_at: new Date(
          Date.now() + 5 * 60_000,
        ).toISOString(),
      });
      if (!claimed) {
        return failure(
          409,
          "transition_conflict",
          "Another completion request is already processing this image.",
          true,
        );
      }
      session = claimed;
      ownsProcessingLease = true;
    } else if (session.status === "processing") {
      const leaseExpiresAt = session.processing_lease_expires_at
        ? new Date(session.processing_lease_expires_at).getTime()
        : 0;
      if (leaseExpiresAt > Date.now()) {
        return failure(
          409,
          "processing_active",
          "Another completion request is processing this image.",
          true,
        );
      }
      const failed = await markFailure(input.supabase, session, {
        status: "retryable_failure",
        errorCode: "processing_lease_expired",
      });
      if (!failed) {
        return failure(
          409,
          "transition_conflict",
          "The upload session changed. Refresh and retry.",
          true,
        );
      }
      return failure(
        409,
        "processing_lease_expired",
        "The previous processing lease expired. Retry completion.",
        true,
      );
    }

    if (!ownsProcessingLease) {
      return failure(
        409,
        "processing_active",
        "Another completion request is processing this image.",
        true,
      );
    }
    sanitized = await downloadAndSanitize(input.supabase, session);
    if (!sanitized.ok) {
      await markFailure(input.supabase, session, {
        status: sanitized.terminal
          ? "terminal_failure"
          : "retryable_failure",
        errorCode: sanitized.code,
      });
      return failure(
        sanitized.terminal ? 422 : 409,
        sanitized.code,
        sanitized.message,
        !sanitized.terminal,
      );
    }

    const privateStored = await ensureStoredObject({
      supabase: input.supabase,
      bucket: PROJECT_MEDIA_PRIVATE_BUCKET,
      path: session.private_sanitized_path,
      bytes: sanitized.bytes,
    });
    if (!privateStored) {
      await markFailure(input.supabase, session, {
        status: "retryable_failure",
        errorCode: "sanitization_failed",
      });
      return failure(
        503,
        "sanitization_failed",
        "The sanitized image could not be stored safely.",
        true,
      );
    }

    const next = await transitionSession(input.supabase, session, {
      status: "sanitized",
      verified_source_mime_type: sanitized.sourceMime,
      verified_source_byte_size: sanitized.sourceSize,
      final_mime_type: "image/webp",
      final_byte_size: sanitized.bytes.byteLength,
      width: sanitized.width,
      height: sanitized.height,
      sanitized_sha256: sanitized.sha256,
      intended_public_path: sanitized.publicPath,
      processing_lease_expires_at: null,
      error_code: null,
    });
    if (!next) {
      return failure(
        409,
        "database_conflict",
        "The sanitized upload could not be reconciled.",
        true,
      );
    }
    session = next;
  } else {
    const { data: privateSanitized, error } = await input.supabase.storage
      .from(PROJECT_MEDIA_PRIVATE_BUCKET)
      .download(session.private_sanitized_path);
    if (
      error ||
      !privateSanitized ||
      !session.verified_source_mime_type ||
      !session.verified_source_byte_size ||
      !session.width ||
      !session.height ||
      !session.sanitized_sha256 ||
      !session.intended_public_path
    ) {
      return failure(
        409,
        "sanitization_failed",
        "The sanitized upload is incomplete.",
        true,
      );
    }
    sanitized = {
      ok: true,
      sourceMime: session.verified_source_mime_type as ProjectMediaMimeType,
      sourceSize: session.verified_source_byte_size,
      bytes: Buffer.from(await privateSanitized.arrayBuffer()),
      width: session.width,
      height: session.height,
      sha256: session.sanitized_sha256,
      publicPath: session.intended_public_path,
    };
  }

  let ownsPromotionLease = false;
  if (session.status === "sanitized") {
    const claimed = await transitionSession(input.supabase, session, {
      status: "promoting",
      processing_lease_expires_at: new Date(
        Date.now() + 5 * 60_000,
      ).toISOString(),
      error_code: null,
    });
    if (!claimed) {
      return failure(
        409,
        "transition_conflict",
        "Another completion request is promoting this image.",
        true,
      );
    }
    session = claimed;
    ownsPromotionLease = true;
  } else if (session.status === "promoting") {
    const leaseExpiresAt = session.processing_lease_expires_at
      ? new Date(session.processing_lease_expires_at).getTime()
      : 0;
    if (leaseExpiresAt > Date.now()) {
      return failure(
        409,
        "promotion_active",
        "Another completion request is promoting this image.",
        true,
      );
    }
    const failed = await markFailure(input.supabase, session, {
      status: "retryable_failure",
      errorCode: "processing_lease_expired",
    });
    if (!failed) {
      return failure(
        409,
        "transition_conflict",
        "The upload session changed. Refresh and retry.",
        true,
      );
    }
    return failure(
      409,
      "processing_lease_expired",
      "The previous promotion lease expired. Retry completion.",
      true,
    );
  }
  if (session.status !== "promoting" || !ownsPromotionLease) {
    return failure(
      409,
      "invalid_transition",
      "The upload session is not ready for completion.",
      isRetryableMediaStatus(session.status),
    );
  }

  const publicStored = await ensureStoredObject({
    supabase: input.supabase,
    bucket: PROJECT_MEDIA_PUBLIC_BUCKET,
    path: sanitized.publicPath,
    bytes: sanitized.bytes,
  });
  if (!publicStored) {
    await markFailure(input.supabase, session, {
      status: "retryable_failure",
      errorCode: "promotion_failed",
    });
    return failure(
      503,
      "promotion_failed",
      "The public image could not be reconciled safely.",
      true,
    );
  }

  const mediaRecord = await findOrCreateMediaAsset({
    supabase: input.supabase,
    userId: input.userId,
    projectTitle: project.title,
    sha256: sanitized.sha256,
    path: sanitized.publicPath,
    bytes: sanitized.bytes,
    width: sanitized.width,
    height: sanitized.height,
  });
  if (!mediaRecord) {
    await markFailure(input.supabase, session, {
      status: "retryable_failure",
      errorCode: "database_conflict",
    });
    return failure(
      409,
      "database_conflict",
      "The media record could not be reconciled safely.",
      true,
    );
  }

  const completedAt = new Date().toISOString();
  const completed = await transitionSession(input.supabase, session, {
    status: "cleanup_pending",
    media_asset_id: mediaRecord.id,
    completed_at: completedAt,
    processing_lease_expires_at: null,
    error_code: "private_cleanup_pending",
  });
  if (!completed) {
    return failure(
      409,
      "database_conflict",
      "The completed upload is awaiting reconciliation.",
      true,
    );
  }

  const projectColumn =
    binding.slot === "cover" ? "cover_media_id" : "thumbnail_media_id";
  const { error: assignmentError } = await input.supabase
    .from("projects")
    .update({ [projectColumn]: mediaRecord.id })
    .eq("id", binding.projectId);

  await recordAudit(input.supabase, {
    actorId: input.userId,
    action: "media.upload.complete",
    uploadId: session.id,
    mediaId: String(mediaRecord.id),
    status: "cleanup_pending",
    requestId: binding.requestId,
    sha256: sanitized.sha256,
  });
  revalidatePath("/admin/projects");
  revalidatePath(`/admin/projects/${binding.projectId}/edit`);
  revalidatePath("/projects");
  revalidatePath(`/projects/${project.slug}`);

  if (assignmentError) {
    return failure(
      409,
      "assignment_pending",
      "The image is complete but its project assignment needs a retry.",
      true,
    );
  }

  return {
    ok: true,
    value: {
      sessionId: completed.id,
      lifecycleStatus: completed.status,
      media: safeAsset(input.supabase, mediaRecord),
      slot: binding.slot,
      cleanupPending: true,
    },
  };
}

export async function getAdminProjectMedia(
  supabase: DatabaseClient,
  projectId: string,
) {
  if (!isUuid(projectId)) return { cover: null, thumbnail: null };
  const { data: project } = await supabase
    .from("projects")
    .select("cover_media_id, thumbnail_media_id")
    .eq("id", projectId)
    .maybeSingle();
  if (!project) return { cover: null, thumbnail: null };

  const ids = [project.cover_media_id, project.thumbnail_media_id].filter(
    (value): value is string => typeof value === "string",
  );
  if (ids.length === 0) return { cover: null, thumbnail: null };

  const { data } = await supabase
    .from("media_assets")
    .select(mediaColumns)
    .in("id", ids);
  const byId = new Map(
    (data ?? []).map((media) => [media.id, safeAsset(supabase, media)]),
  );
  return {
    cover: project.cover_media_id
      ? (byId.get(project.cover_media_id) ?? null)
      : null,
    thumbnail: project.thumbnail_media_id
      ? (byId.get(project.thumbnail_media_id) ?? null)
      : null,
  };
}

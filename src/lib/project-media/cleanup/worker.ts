import {
  PROJECT_MEDIA_CLEANUP_BATCH_SIZE,
  PROJECT_MEDIA_CLEANUP_BUCKET,
  PROJECT_MEDIA_CLEANUP_LEASE_SECONDS,
  PROJECT_MEDIA_CLEANUP_RUNTIME_MS,
  PROJECT_MEDIA_CLEANUP_STOP_BUFFER_MS,
} from "./config";
import { parseCleanupTarget, type CleanupTarget } from "./path-validation";

type RpcResult = { data: unknown; error: unknown };
type RemoveResult = { error: unknown };

export type CleanupWorkerClient = {
  rpc(
    functionName: string,
    parameters: Record<string, unknown>,
  ): Promise<RpcResult>;
  storage: {
    from(bucket: string): {
      remove(paths: string[]): Promise<RemoveResult>;
    };
  };
};

export type CleanupWorkerResult = {
  claimed: number;
  succeeded: number;
  retried: number;
  permanentFailures: number;
};

function isMissingObjectError(error: unknown) {
  if (!error || typeof error !== "object") return false;
  const candidate = error as Record<string, unknown>;
  return (
    candidate.status === 404 ||
    candidate.statusCode === 404 ||
    candidate.statusCode === "404" ||
    candidate.code === "404" ||
    candidate.code === "not_found" ||
    candidate.code === "NoSuchKey"
  );
}

async function recordFailure(
  client: CleanupWorkerClient,
  target: Pick<CleanupTarget, "uploadId" | "leaseToken">,
  errorCode:
    | "storage_unavailable"
    | "private_delete_failed"
    | "invalid_private_path",
) {
  const result = await client.rpc("fail_project_media_cleanup", {
    p_upload_id: target.uploadId,
    p_lease_token: target.leaseToken,
    p_error_code: errorCode,
  });
  if (result.error) return null;
  return result.data === "permanent_failure"
    ? "permanent"
    : result.data === "retryable_failure"
      ? "retry"
      : null;
}

async function removePrivateObject(
  client: CleanupWorkerClient,
  path: string,
) {
  const result = await client.storage
    .from(PROJECT_MEDIA_CLEANUP_BUCKET)
    .remove([path]);
  return !result.error || isMissingObjectError(result.error);
}

export async function runCleanupWorker(
  client: CleanupWorkerClient,
  options: {
    now?: () => number;
    runtimeMs?: number;
    stopBufferMs?: number;
  } = {},
): Promise<CleanupWorkerResult> {
  const now = options.now ?? Date.now;
  const runtimeMs = options.runtimeMs ?? PROJECT_MEDIA_CLEANUP_RUNTIME_MS;
  const stopBufferMs =
    options.stopBufferMs ?? PROJECT_MEDIA_CLEANUP_STOP_BUFFER_MS;
  const startedAt = now();
  const counts: CleanupWorkerResult = {
    claimed: 0,
    succeeded: 0,
    retried: 0,
    permanentFailures: 0,
  };

  const claimed = await client.rpc("claim_project_media_cleanup_jobs", {
    p_batch_size: PROJECT_MEDIA_CLEANUP_BATCH_SIZE,
    p_lease_seconds: PROJECT_MEDIA_CLEANUP_LEASE_SECONDS,
  });
  if (claimed.error) throw new Error("cleanup_claim_failed");

  const rows = Array.isArray(claimed.data) ? claimed.data : [];
  counts.claimed = Math.min(rows.length, PROJECT_MEDIA_CLEANUP_BATCH_SIZE);

  for (const row of rows.slice(0, PROJECT_MEDIA_CLEANUP_BATCH_SIZE)) {
    if (now() - startedAt >= runtimeMs - stopBufferMs) break;

    const target = parseCleanupTarget(row);
    if (!target) {
      const raw = row as Record<string, unknown> | null;
      if (
        raw &&
        typeof raw.upload_id === "string" &&
        typeof raw.lease_token === "string"
      ) {
        const outcome = await recordFailure(
          client,
          { uploadId: raw.upload_id, leaseToken: raw.lease_token },
          "invalid_private_path",
        );
        if (outcome === "permanent") counts.permanentFailures += 1;
        if (outcome === "retry") counts.retried += 1;
      }
      continue;
    }

    const sourceRemoved = await removePrivateObject(client, target.sourcePath);
    const sanitizedRemoved = await removePrivateObject(
      client,
      target.sanitizedPath,
    );
    if (!sourceRemoved || !sanitizedRemoved) {
      const outcome = await recordFailure(
        client,
        target,
        "private_delete_failed",
      );
      if (outcome === "permanent") counts.permanentFailures += 1;
      if (outcome === "retry") counts.retried += 1;
      continue;
    }

    const completed = await client.rpc("complete_project_media_cleanup", {
      p_upload_id: target.uploadId,
      p_lease_token: target.leaseToken,
    });
    if (!completed.error && completed.data === "completed") {
      counts.succeeded += 1;
    } else if (!completed.error && completed.data === "retryable_failure") {
      counts.retried += 1;
    } else if (!completed.error && completed.data === "permanent_failure") {
      counts.permanentFailures += 1;
    }
  }

  return counts;
}

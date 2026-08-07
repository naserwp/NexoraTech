import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { describe, test } from "node:test";
import { hasValidCronAuthorization } from "../../src/lib/project-media/cleanup/auth";
import { PROJECT_MEDIA_CLEANUP_BUCKET } from "../../src/lib/project-media/cleanup/config";
import { parseCleanupTarget } from "../../src/lib/project-media/cleanup/path-validation";
import {
  runCleanupWorker,
  type CleanupWorkerClient,
} from "../../src/lib/project-media/cleanup/worker";

const uploadId = "11111111-1111-4111-8111-111111111111";
const leaseToken = "22222222-2222-4222-8222-222222222222";
const sourcePath = `pending/${uploadId}/33333333-3333-4333-8333-333333333333.jpg`;
const sanitizedPath = `pending/${uploadId}/44444444-4444-4444-8444-444444444444.webp`;

function target(overrides: Record<string, unknown> = {}) {
  return {
    upload_id: uploadId,
    lease_token: leaseToken,
    private_source_path: sourcePath,
    private_sanitized_path: sanitizedPath,
    attempt_number: 1,
    lifecycle_category: "cleanup_pending",
    ...overrides,
  };
}

function mockClient(input: {
  rows?: unknown[];
  removeErrors?: unknown[];
  failureState?: "retryable_failure" | "permanent_failure" | null;
  completion?:
    | "completed"
    | "retryable_failure"
    | "permanent_failure"
    | null;
}) {
  const calls = {
    rpc: [] as Array<{ name: string; parameters: Record<string, unknown> }>,
    remove: [] as Array<{ bucket: string; paths: string[] }>,
  };
  let removeIndex = 0;
  const client: CleanupWorkerClient = {
    async rpc(name, parameters) {
      calls.rpc.push({ name, parameters });
      if (name === "claim_project_media_cleanup_jobs") {
        return { data: input.rows ?? [], error: null };
      }
      if (name === "fail_project_media_cleanup") {
        return { data: input.failureState ?? "retryable_failure", error: null };
      }
      return {
        data:
          input.completion === undefined ? "completed" : input.completion,
        error: null,
      };
    },
    storage: {
      from(bucket) {
        return {
          async remove(paths) {
            calls.remove.push({ bucket, paths });
            const error = input.removeErrors?.[removeIndex] ?? null;
            removeIndex += 1;
            return { error };
          },
        };
      },
    },
  };
  return { client, calls };
}

describe("cleanup cron authentication", () => {
  test("rejects missing, malformed, and incorrect authorization", () => {
    assert.equal(hasValidCronAuthorization(null, "expected"), false);
    assert.equal(hasValidCronAuthorization("Basic expected", "expected"), false);
    assert.equal(hasValidCronAuthorization("Bearer wrong", "expected"), false);
    assert.equal(hasValidCronAuthorization("Bearer expected ", "expected"), false);
  });

  test("accepts the exact bearer secret", () => {
    assert.equal(hasValidCronAuthorization("Bearer expected", "expected"), true);
    assert.equal(hasValidCronAuthorization("Bearer short", "much-longer"), false);
  });

  test("route is dynamic, no-store, parameter-free, and safely configured", async () => {
    const route = await readFile(
      "src/app/api/internal/project-media/cleanup/route.ts",
      "utf8",
    );
    assert.match(route, /dynamic = "force-dynamic"/);
    assert.match(route, /Cache-Control": "no-store"/);
    assert.match(route, /process\.env\.CRON_SECRET/);
    assert.match(route, /status: 401/);
    assert.match(route, /status: 503/);
    assert.match(route, /status: 500/);
    assert.doesNotMatch(route, /searchParams|cookies\(|request\.json\(/);
    assert.match(
      route,
      /if \(!cronSecret\)[\s\S]*?\{ error: "unauthorized" \}[\s\S]*?status: 401/,
    );
  });
});

describe("cleanup target validation", () => {
  test("accepts only matched, UUID-based private paths", () => {
    assert.ok(parseCleanupTarget(target()));
    assert.equal(
      parseCleanupTarget(target({ private_source_path: "/etc/passwd" })),
      null,
    );
    assert.equal(
      parseCleanupTarget(
        target({
          private_source_path:
            "pending/aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa/33333333-3333-4333-8333-333333333333.jpg",
        }),
      ),
      null,
    );
  });

  test("rejects public paths and unknown lifecycle categories", () => {
    assert.equal(
      parseCleanupTarget(
        target({ private_source_path: "projects/aa/hash.webp" }),
      ),
      null,
    );
    assert.equal(
      parseCleanupTarget(target({ lifecycle_category: "completed" })),
      null,
    );
  });
});

describe("bounded cleanup worker", () => {
  test("returns an empty aggregate for an empty eligible batch", async () => {
    const { client } = mockClient({ rows: [] });
    assert.deepEqual(await runCleanupWorker(client), {
      claimed: 0,
      succeeded: 0,
      retried: 0,
      permanentFailures: 0,
    });
  });

  test("deletes both exact private objects and completes the lease", async () => {
    const { client, calls } = mockClient({ rows: [target()] });
    const result = await runCleanupWorker(client);
    assert.equal(result.succeeded, 1);
    assert.deepEqual(
      calls.remove.map((call) => call.paths),
      [[sourcePath], [sanitizedPath]],
    );
    assert.ok(
      calls.remove.every(
        (call) => call.bucket === PROJECT_MEDIA_CLEANUP_BUCKET,
      ),
    );
    assert.equal(
      calls.rpc.at(-1)?.name,
      "complete_project_media_cleanup",
    );
  });

  test("treats already-missing objects as successful and converges after partial deletion", async () => {
    const missing = { statusCode: "404", message: "not returned" };
    const { client } = mockClient({
      rows: [target()],
      removeErrors: [missing, null],
    });
    assert.equal((await runCleanupWorker(client)).succeeded, 1);
  });

  test("duplicate or stale completion is non-mutating and does not report success", async () => {
    const { client } = mockClient({
      rows: [target()],
      completion: null,
    });
    assert.equal((await runCleanupWorker(client)).succeeded, 0);
  });

  test("counts a lifecycle-change completion outcome without reporting success", async () => {
    const retry = mockClient({
      rows: [target()],
      completion: "retryable_failure",
    });
    assert.deepEqual(await runCleanupWorker(retry.client), {
      claimed: 1,
      succeeded: 0,
      retried: 1,
      permanentFailures: 0,
    });

    const permanent = mockClient({
      rows: [target()],
      completion: "permanent_failure",
    });
    assert.equal(
      (await runCleanupWorker(permanent.client)).permanentFailures,
      1,
    );
  });

  test("retries a private deletion failure without exposing the provider error", async () => {
    const { client, calls } = mockClient({
      rows: [target()],
      removeErrors: [{ statusCode: "503", message: "sensitive provider text" }],
    });
    const result = await runCleanupWorker(client);
    assert.equal(result.retried, 1);
    const failure = calls.rpc.find(
      (call) => call.name === "fail_project_media_cleanup",
    );
    assert.equal(failure?.parameters.p_error_code, "private_delete_failed");
    assert.doesNotMatch(JSON.stringify(result), /sensitive|path|upload/i);
  });

  test("marks malformed claimed paths permanently without a deletion attempt", async () => {
    const { client, calls } = mockClient({
      rows: [target({ private_source_path: "projects/aa/object.webp" })],
      failureState: "permanent_failure",
    });
    const result = await runCleanupWorker(client);
    assert.equal(result.permanentFailures, 1);
    assert.equal(calls.remove.length, 0);
    assert.equal(
      calls.rpc.at(-1)?.parameters.p_error_code,
      "invalid_private_path",
    );
  });

  test("uses fixed claim bounds and never accepts request-controlled targets", async () => {
    const { client, calls } = mockClient({ rows: [target()] });
    await runCleanupWorker(client);
    assert.deepEqual(calls.rpc[0], {
      name: "claim_project_media_cleanup_jobs",
      parameters: { p_batch_size: 10, p_lease_seconds: 120 },
    });
  });

  test("stops processing near the runtime budget", async () => {
    const { client, calls } = mockClient({ rows: [target(), target()] });
    const ticks = [0, 43_000];
    await runCleanupWorker(client, {
      now: () => ticks.shift() ?? 43_000,
      runtimeMs: 45_000,
      stopBufferMs: 3_000,
    });
    assert.equal(calls.remove.length, 0);
  });

  test("cannot delete from the public bucket", async () => {
    const worker = await readFile(
      "src/lib/project-media/cleanup/worker.ts",
      "utf8",
    );
    assert.doesNotMatch(worker, /PROJECT_MEDIA_PUBLIC_BUCKET|project-media-public/);
    assert.match(worker, /PROJECT_MEDIA_CLEANUP_BUCKET/);
  });
});

describe("server credential boundary", () => {
  test("keeps cleanup credentials and privileged client out of browser modules", async () => {
    const browserFiles = [
      "src/lib/project-media/cleanup/auth.ts",
      "src/lib/project-media/cleanup/config.ts",
      "src/lib/project-media/cleanup/path-validation.ts",
      "src/lib/project-media/cleanup/worker.ts",
    ];
    for (const file of browserFiles) {
      const source = await readFile(file, "utf8");
      assert.doesNotMatch(
        source,
        /SUPABASE_SECRET_KEY|CRON_SECRET|createPrivilegedSupabaseClient/,
      );
    }
    const server = await readFile(
      "src/lib/project-media/cleanup/server.ts",
      "utf8",
    );
    assert.match(server, /import "server-only"/);
    assert.match(server, /createPrivilegedSupabaseClient/);
  });
});

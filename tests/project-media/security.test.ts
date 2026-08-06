import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { describe, test } from "node:test";
import {
  createPrivateMediaPaths,
  createProjectMediaBinding,
  createPublicMediaPath,
  parseProjectMediaBinding,
} from "../../src/lib/project-media/binding";
import {
  PROJECT_MEDIA_MAX_BYTES,
  PROJECT_MEDIA_PRIVATE_BUCKET,
  PROJECT_MEDIA_PUBLIC_BUCKET,
} from "../../src/lib/project-media/config";
import {
  isRetryableMediaStatus,
  validateMediaUploadRequest,
} from "../../src/lib/project-media/validation";

const projectId = "11111111-1111-4111-8111-111111111111";
const requestId = "22222222-2222-4222-8222-222222222222";
const sessionId = "33333333-3333-4333-8333-333333333333";
const objectId = "44444444-4444-4444-8444-444444444444";
const sanitizedId = "55555555-5555-4555-8555-555555555555";

function validRequest(overrides: Record<string, unknown> = {}) {
  return {
    projectId,
    requestId,
    filename: "project-cover.jpg",
    mimeType: "image/jpeg",
    byteSize: 1024,
    slot: "cover",
    ...overrides,
  };
}

describe("project media request validation", () => {
  test("accepts an allowlisted, bounded request", () => {
    const result = validateMediaUploadRequest(validRequest());
    assert.equal(result.ok, true);
    if (result.ok) assert.equal(result.value.extension, "jpg");
  });

  test("rejects invalid project IDs and malformed requests", () => {
    assert.equal(
      validateMediaUploadRequest(validRequest({ projectId: "../project" })).ok,
      false,
    );
    assert.equal(validateMediaUploadRequest(null).ok, false);
  });

  test("rejects MIME spoofing and unsupported file types", () => {
    const mismatch = validateMediaUploadRequest(
      validRequest({ filename: "cover.png" }),
    );
    assert.equal(mismatch.ok ? null : mismatch.code, "type_mismatch");
    const svg = validateMediaUploadRequest(
      validRequest({ filename: "cover.svg", mimeType: "image/svg+xml" }),
    );
    assert.equal(svg.ok ? null : svg.code, "unsupported_type");
  });

  test("rejects oversize and empty files", () => {
    const large = validateMediaUploadRequest(
      validRequest({ byteSize: PROJECT_MEDIA_MAX_BYTES + 1 }),
    );
    assert.equal(large.ok ? null : large.code, "file_too_large");
    const empty = validateMediaUploadRequest(validRequest({ byteSize: 0 }));
    assert.equal(empty.ok ? null : empty.code, "invalid_size");
  });

  test("drops arbitrary identity, bucket, path, media, and lifecycle fields", () => {
    const result = validateMediaUploadRequest(
      validRequest({
        userId: "attacker",
        bucket: "attacker-bucket",
        path: "../../object",
        mediaId: requestId,
        status: "completed",
      }),
    );
    assert.equal(result.ok, true);
    if (result.ok) {
      assert.deepEqual(Object.keys(result.value).sort(), [
        "byteSize",
        "extension",
        "filename",
        "mimeType",
        "projectId",
        "requestId",
        "slot",
      ]);
    }
  });
});

describe("server-controlled identity and paths", () => {
  test("binds project, slot, and idempotency request", () => {
    const binding = createProjectMediaBinding({
      projectId,
      slot: "thumbnail",
      requestId,
    });
    assert.deepEqual(parseProjectMediaBinding(binding), {
      projectId,
      slot: "thumbnail",
      requestId,
    });
    assert.equal(parseProjectMediaBinding("pm.invalid.cover.invalid"), null);
  });

  test("generates only approved private and immutable public paths", () => {
    assert.deepEqual(
      createPrivateMediaPaths({
        sessionId,
        sourceObjectId: objectId,
        sanitizedObjectId: sanitizedId,
        sourceExtension: "jpg",
      }),
      {
        sourcePath: `pending/${sessionId}/${objectId}.jpg`,
        sanitizedPath: `pending/${sessionId}/${sanitizedId}.webp`,
      },
    );
    const hash = "ab".repeat(32);
    assert.equal(createPublicMediaPath(hash), `projects/ab/${hash}.webp`);
  });

  test("limits retries to nonterminal lifecycle states", () => {
    assert.equal(isRetryableMediaStatus("retryable_failure"), true);
    assert.equal(isRetryableMediaStatus("completed"), false);
    assert.equal(isRetryableMediaStatus("terminal_failure"), false);
    assert.equal(isRetryableMediaStatus("expired"), false);
  });

  test("constructs a valid server-bound session identity", () => {
    const binding = createProjectMediaBinding({
      projectId,
      slot: "cover",
      requestId,
    });
    const paths = createPrivateMediaPaths({
      sessionId,
      sourceObjectId: objectId,
      sanitizedObjectId: sanitizedId,
      sourceExtension: "webp",
    });
    assert.ok(parseProjectMediaBinding(binding));
    assert.match(paths.sourcePath, /^pending\/[0-9a-f-]{36}\/[0-9a-f-]{36}\.webp$/);
    assert.match(paths.sanitizedPath, /^pending\/[0-9a-f-]{36}\/[0-9a-f-]{36}\.webp$/);
  });
});

describe("route and service security boundaries", () => {
  test("reauthorizes both mutations and distinguishes 401/403", async () => {
    const createRoute = await readFile(
      "src/app/api/admin/project-media/sessions/route.ts",
      "utf8",
    );
    const completeRoute = await readFile(
      "src/app/api/admin/project-media/sessions/[id]/complete/route.ts",
      "utf8",
    );
    for (const source of [createRoute, completeRoute]) {
      assert.match(source, /getApprovedAdminAuthorization\(\)/);
      assert.match(source, /401/);
      assert.match(source, /403/);
    }
  });

  test("keeps buckets, object paths, and record fields server-controlled", async () => {
    const service = await readFile("src/lib/project-media/server.ts", "utf8");
    assert.match(service, /randomUUID\(\)/);
    assert.match(service, /createPrivateMediaPaths/);
    assert.match(service, /createPublicMediaPath/);
    assert.match(service, /\.eq\("id", request\.projectId\)/);
    assert.match(service, /content_sha256/);
    assert.match(service, /upsert: false/);
    assert.doesNotMatch(service, /SUPABASE_SECRET_KEY|createPrivileged/);
    assert.equal(PROJECT_MEDIA_PRIVATE_BUCKET, "project-media-private");
    assert.equal(PROJECT_MEDIA_PUBLIC_BUCKET, "project-media-public");
  });

  test("requires decode checks, sanitization, hashing, CAS, and audit", async () => {
    const service = await readFile("src/lib/project-media/server.ts", "utf8");
    assert.match(service, /limitInputPixels: PROJECT_MEDIA_MAX_PIXELS/);
    assert.match(service, /\.metadata\(\)/);
    assert.match(service, /\.rotate\(\)/);
    assert.match(service, /\.webp\(\{ quality: 82, effort: 4 \}\)/);
    assert.match(service, /createHash\("sha256"\)/);
    assert.match(service, /\.eq\("updated_at", session\.updated_at\)/);
    assert.match(service, /processing_lease_expired/);
    assert.match(service, /media\.upload\.complete/);
  });

  test("covers missing upload, metadata mismatch, expiry, and invalid transitions", async () => {
    const service = await readFile("src/lib/project-media/server.ts", "utf8");
    assert.match(service, /code: "upload_missing"/);
    assert.match(service, /code: "source_type_invalid"/);
    assert.match(service, /"session_expired"/);
    assert.match(service, /"invalid_transition"/);
    assert.match(service, /"terminal_failure"/);
    assert.match(service, /"retryable_failure"/);
  });

  test("reconciles repeated completion and duplicate content without overwrite", async () => {
    const service = await readFile("src/lib/project-media/server.ts", "utf8");
    assert.match(
      service,
      /session\.status === "completed" \|\| session\.status === "cleanup_pending"/,
    );
    assert.match(service, /\.eq\("content_sha256", input\.sha256\)/);
    assert.match(service, /error\?\.code === "23505"/);
    assert.match(service, /matchesExpectedAsset/);
    assert.match(service, /existingHash === expectedHash/);
    assert.match(service, /upsert: false/);
  });

  test("keeps secrets out of Client Components", async () => {
    const client = await readFile(
      "src/components/admin/project-media-uploader.tsx",
      "utf8",
    );
    assert.doesNotMatch(
      client,
      /SUPABASE_SECRET_KEY|service_role|createPrivileged|Authorization:\s*Bearer/i,
    );
    assert.match(client, /uploadToSignedUrl/);
  });

  test("defers destructive cleanup in this milestone", async () => {
    const source = await readFile("src/lib/project-media/server.ts", "utf8");
    assert.doesNotMatch(source, /\.remove\(/);
    assert.match(source, /status: "cleanup_pending"/);
    assert.match(source, /private_cleanup_pending/);
  });
});

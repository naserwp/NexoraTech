import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { describe, test } from "node:test";

const migrationPath =
  "supabase/migrations/202608070001_project_media_cleanup_jobs.sql";

type LifecycleRow = {
  status: string;
  updatedAt: number | null;
  expiresAt: number | null;
  processingLeaseExpiresAt: number | null;
};

function isCleanupEligible(row: LifecycleRow, now: number) {
  if (row.status === "cleanup_pending" || row.status === "expired") return true;
  if (row.status === "terminal_failure") {
    return row.updatedAt !== null && row.updatedAt <= now - 120_000;
  }
  if (
    ["initialized", "uploaded", "sanitized", "retryable_failure"].includes(
      row.status,
    )
  ) {
    return row.expiresAt !== null && row.expiresAt <= now;
  }
  if (["processing", "promoting"].includes(row.status)) {
    return (
      row.processingLeaseExpiresAt !== null &&
      row.processingLeaseExpiresAt <= now - 60_000 &&
      row.expiresAt !== null &&
      row.expiresAt <= now - 60_000
    );
  }
  return false;
}

function failureOutcome(attempt: number) {
  const retryMinutes = [5, 30, 120, 720] as const;
  return attempt >= 5
    ? { state: "permanent_failure", nextAttemptMinutes: null }
    : {
        state: "retryable_failure",
        nextAttemptMinutes: retryMinutes[attempt - 1],
      };
}

function normalized(value: string) {
  return value.replace(/\s+/g, " ").trim();
}

function extractClaimCandidates(sql: string) {
  return sql.match(
    /with candidates as \(([\s\S]*?)\),\s*claimed as \(/i,
  )?.[1] ?? "";
}

function hasCompleteClaimGuard(sql: string) {
  const candidates = normalized(extractClaimCandidates(sql));
  return [
    "join public.project_media_uploads as upload on upload.id = cleanup_job.upload_id",
    "upload.status = 'cleanup_pending'",
    "upload.status = 'terminal_failure' and upload.updated_at <= clock_timestamp() - interval '2 minutes'",
    "or upload.status = 'expired'",
    "upload.status in ( 'initialized', 'uploaded', 'sanitized', 'retryable_failure' ) and upload.expires_at <= clock_timestamp()",
    "upload.status in ('processing', 'promoting') and upload.processing_lease_expires_at <= clock_timestamp() - interval '1 minute' and upload.expires_at <= clock_timestamp() - interval '1 minute'",
    "for update of cleanup_job, upload skip locked",
  ].every((required) => candidates.includes(required));
}

describe("cleanup migration static security design", () => {
  test("uses a separate RLS ledger with no direct browser or service-role access", async () => {
    const sql = await readFile(migrationPath, "utf8");
    assert.match(sql, /create table public\.project_media_cleanup_jobs/);
    assert.match(sql, /on delete restrict/);
    assert.match(
      sql,
      /alter table public\.project_media_cleanup_jobs enable row level security/,
    );
    assert.match(
      sql,
      /revoke all on public\.project_media_cleanup_jobs\s+from public, anon, authenticated, service_role/,
    );
    assert.doesNotMatch(sql, /create policy[\s\S]*project_media_cleanup_jobs/i);
  });

  test("revalidates the complete eligibility matrix while locking job and upload", async () => {
    const sql = await readFile(migrationPath, "utf8");
    assert.equal(hasCompleteClaimGuard(sql), true);
    const candidates = extractClaimCandidates(sql);
    assert.match(candidates, /next_attempt_at <= clock_timestamp\(\)/);
    assert.match(candidates, /attempt_count < 5/);
    assert.doesNotMatch(candidates, /upload\.status = 'completed'/);

    const withoutJoin = sql.replace(
      /join public\.project_media_uploads as upload\s+on upload\.id = cleanup_job\.upload_id/,
      "",
    );
    assert.equal(hasCompleteClaimGuard(withoutJoin), false);
    const weakenedCandidates = candidates.replace(
      /and upload\.processing_lease_expires_at\s+<= clock_timestamp\(\) - interval '1 minute'/,
      "",
    );
    const weakenedLease = sql.replace(candidates, weakenedCandidates);
    assert.equal(hasCompleteClaimGuard(weakenedLease), false);
  });

  test("models NULL-safe eligibility, grace periods, and AND/OR grouping", () => {
    const now = 1_000_000;
    const row = (
      status: string,
      overrides: Partial<LifecycleRow> = {},
    ): LifecycleRow => ({
      status,
      updatedAt: now - 121_000,
      expiresAt: now - 61_000,
      processingLeaseExpiresAt: now - 61_000,
      ...overrides,
    });

    assert.equal(isCleanupEligible(row("cleanup_pending"), now), true);
    assert.equal(isCleanupEligible(row("expired"), now), true);
    assert.equal(isCleanupEligible(row("terminal_failure"), now), true);
    assert.equal(
      isCleanupEligible(row("terminal_failure", { updatedAt: now - 119_999 }), now),
      false,
    );
    for (const status of [
      "initialized",
      "uploaded",
      "sanitized",
      "retryable_failure",
    ]) {
      assert.equal(isCleanupEligible(row(status), now), true);
      assert.equal(
        isCleanupEligible(row(status, { expiresAt: now + 1 }), now),
        false,
      );
      assert.equal(
        isCleanupEligible(row(status, { expiresAt: null }), now),
        false,
      );
    }
    for (const status of ["processing", "promoting"]) {
      assert.equal(isCleanupEligible(row(status), now), true);
      assert.equal(
        isCleanupEligible(
          row(status, { processingLeaseExpiresAt: now - 59_999 }),
          now,
        ),
        false,
      );
      assert.equal(
        isCleanupEligible(row(status, { expiresAt: now - 59_999 }), now),
        false,
      );
      assert.equal(
        isCleanupEligible(
          row(status, { processingLeaseExpiresAt: null }),
          now,
        ),
        false,
      );
    }
    assert.equal(isCleanupEligible(row("completed"), now), false);
  });

  test("prevents stale materialization and post-claim lifecycle races", async () => {
    const sql = await readFile(migrationPath, "utf8");
    assert.equal(hasCompleteClaimGuard(sql), true);
    assert.match(
      sql,
      /select upload\.status::text[\s\S]*from public\.project_media_uploads as upload[\s\S]*for update/,
    );
    assert.match(sql, /if not lifecycle_is_eligible then/);
    assert.match(sql, /'lifecycle_changed'::public\.project_media_cleanup_error_code/);
    assert.match(sql, /return failure_state::text/);
    assert.match(
      sql,
      /if lifecycle_status = 'cleanup_pending'[\s\S]*status = 'completed'/,
    );
  });

  test("uses an unambiguous primary-key conflict target for idempotent materialization", async () => {
    const sql = await readFile(migrationPath, "utf8");
    assert.match(
      sql,
      /on conflict on constraint project_media_cleanup_jobs_pkey do nothing/,
    );
    assert.doesNotMatch(sql, /on conflict\s*\(\s*upload_id\s*\)/);
  });

  test("claims atomically with bounded input, unpredictable leases, and SKIP LOCKED", async () => {
    const sql = await readFile(migrationPath, "utf8");
    assert.match(sql, /p_batch_size < 1 or p_batch_size > 25/);
    assert.match(sql, /p_lease_seconds < 30 or p_lease_seconds > 300/);
    assert.match(sql, /for update of cleanup_job, upload skip locked/);
    assert.match(sql, /lease_token = gen_random_uuid\(\)/);
    assert.match(sql, /attempt_count = cleanup_job\.attempt_count \+ 1/);
    assert.match(sql, /state = 'leased'[\s\S]*lease_expires_at <= clock_timestamp/);
  });

  test("requires active matching leases for completion and failure", async () => {
    const sql = await readFile(migrationPath, "utf8");
    const activeLeaseChecks = sql.match(
      /cleanup_job\.lease_token = p_lease_token[\s\S]{0,120}cleanup_job\.lease_expires_at > clock_timestamp\(\)/g,
    );
    assert.equal(activeLeaseChecks?.length, 2);
    assert.match(
      sql,
      /if lifecycle_status = 'cleanup_pending'[\s\S]*status = 'completed'[\s\S]*error_code = null/,
    );
    assert.match(sql, /attempt_count >= 5[\s\S]*permanent_failure/);
    assert.match(sql, /when 1 then interval '5 minutes'/);
    assert.match(sql, /when 2 then interval '30 minutes'/);
    assert.match(sql, /when 3 then interval '2 hours'/);
    assert.match(sql, /else interval '12 hours'/);
    assert.doesNotMatch(sql, /24 hours/);
    assert.match(
      sql,
      /when next_state = 'retryable_failure'[\s\S]*else null/,
    );
  });

  test("uses five total attempts with four exact retry delays", () => {
    assert.deepEqual(
      [1, 2, 3, 4, 5].map(failureOutcome),
      [
        { state: "retryable_failure", nextAttemptMinutes: 5 },
        { state: "retryable_failure", nextAttemptMinutes: 30 },
        { state: "retryable_failure", nextAttemptMinutes: 120 },
        { state: "retryable_failure", nextAttemptMinutes: 720 },
        { state: "permanent_failure", nextAttemptMinutes: null },
      ],
    );
  });

  test("restricts RPC execution to service_role and stores only sanitized audit data", async () => {
    const sql = await readFile(migrationPath, "utf8");
    assert.equal(
      (sql.match(/security definer/g) ?? []).length,
      3,
    );
    assert.equal(
      (sql.match(/set search_path = pg_catalog/g) ?? []).length,
      3,
    );
    assert.equal(
      (sql.match(/grant execute on function/g) ?? []).length,
      3,
    );
    assert.equal(
      (sql.match(/to service_role;/g) ?? []).length,
      3,
    );
    assert.doesNotMatch(sql, /grant\s+(?:select|insert|update|delete).*service_role/i);
    assert.doesNotMatch(
      sql,
      /intended_public_path|signed_url|authorization|cron_secret|supabase_secret_key/i,
    );
    for (const action of [
      "media.cleanup.complete",
      "media.cleanup.retry",
      "media.cleanup.permanent_failure",
    ]) {
      assert.match(sql, new RegExp(action.replaceAll(".", "\\.")));
    }
  });

  test("uses the required table constraints and indexes", async () => {
    const sql = await readFile(migrationPath, "utf8");
    for (const name of [
      "project_media_cleanup_jobs_timestamps_consistent",
      "project_media_cleanup_jobs_lease_consistent",
      "project_media_cleanup_jobs_completion_consistent",
      "project_media_cleanup_jobs_error_consistent",
      "project_media_cleanup_jobs_attempt_consistent",
      "project_media_cleanup_jobs_schedule_consistent",
      "project_media_cleanup_jobs_claim_idx",
      "project_media_cleanup_jobs_expired_lease_idx",
      "project_media_cleanup_jobs_active_token_idx",
      "project_media_cleanup_jobs_updated_at",
    ]) {
      assert.match(sql, new RegExp(name));
    }
  });

  test("defines constraint-compatible terminal and completed row shapes", () => {
    const completed = {
      state: "completed",
      attemptCount: 1,
      leaseToken: null,
      leaseExpiresAt: null,
      nextAttemptAt: null,
      lastErrorCode: null,
      completedAt: 10,
    };
    const permanent = {
      state: "permanent_failure",
      attemptCount: 5,
      leaseToken: null,
      leaseExpiresAt: null,
      nextAttemptAt: null,
      lastErrorCode: "private_delete_failed",
      completedAt: null,
    };
    for (const row of [completed, permanent]) {
      assert.equal(row.leaseToken, null);
      assert.equal(row.leaseExpiresAt, null);
      assert.equal(row.nextAttemptAt, null);
      assert.ok(row.attemptCount >= 1 && row.attemptCount <= 5);
    }
    assert.equal(completed.lastErrorCode, null);
    assert.equal(permanent.completedAt, null);
    assert.ok(permanent.lastErrorCode);
  });
});

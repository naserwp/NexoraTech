import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { describe, test } from "node:test";

const migrationPath = "supabase/migrations/202608080001_briefing_generation_runs.sql";

describe("briefing generation migration security contract", () => {
  test("defines the bounded ledger, exact indexes, and owner-scoped RLS", async () => {
    const sql = await readFile(migrationPath, "utf8");
    assert.match(sql, /create table public\.briefing_generation_runs/i);
    assert.match(sql, /unique \(requested_by, idempotency_key\)/i);
    assert.match(sql, /source_packet_sha256 ~ '\^\[0-9a-f\]\{64\}\$'/i);
    assert.match(sql, /source_count between 1 and 12/i);
    assert.match(sql, /source_character_count between 1 and 30000/i);
    assert.match(sql, /attempt_count between 0 and 2/i);
    assert.match(sql, /fallback_used = \(attempt_count = 2\)/i);
    assert.match(sql, /attempt_count <> 2 or fallback_model is not null/i);
    assert.match(sql, /fallback_model is not null and selected_model = fallback_model/i);
    assert.match(sql, /attempt_count = 1 and fallback_used = false and selected_model = primary_model/i);
    assert.match(sql, /attempt_count = 2 and fallback_used = true/i);
    assert.match(sql, /alter table public\.briefing_generation_runs enable row level security/i);
    assert.match(sql, /requested_by = auth\.uid\(\) and private\.is_approved_admin\(\)/i);
    assert.equal((sql.match(/create index briefing_generation_runs_/gi) ?? []).length, 4);
  });

  test("uses three narrow request-bound functions and five-run locking", async () => {
    const sql = await readFile(migrationPath, "utf8");
    assert.equal((sql.match(/create or replace function public\./gi) ?? []).length, 3);
    assert.equal((sql.match(/security definer/gi) ?? []).length, 3);
    assert.equal((sql.match(/set search_path = pg_catalog, public, private, pg_temp/gi) ?? []).length, 3);
    assert.match(sql, /pg_advisory_xact_lock/i);
    assert.match(sql, /p_daily_limit > 5/i);
    assert.match(sql, /idempotency_conflict/i);
    assert.match(sql, /interval '10 minutes'/i);
    assert.match(sql, /grant execute on function public\.reserve_briefing_generation_run[\s\S]*to authenticated/i);
    assert.doesNotMatch(sql, /grant execute[\s\S]*to (?:anon|service_role|public)\s*;/i);
  });

  test("keeps draft persistence atomic, unverified, and unpublished", async () => {
    const sql = await readFile(migrationPath, "utf8");
    assert.match(sql, /'unverified', 'draft', false, caller_id, caller_id/i);
    assert.match(sql, /briefing_items[\s\S]*'unverified'/i);
    assert.match(sql, /briefing_sources[\s\S]*'unverified'/i);
    assert.match(sql, /invalid_draft_source/i);
    assert.match(sql, /briefing_date_conflict/i);
    assert.doesNotMatch(sql, /publication_status\s*=\s*'published'/i);
    assert.doesNotMatch(sql, /alter table public\.(?:briefings|briefing_items|briefing_sources)/i);
    assert.doesNotMatch(sql, /storage\.(?:objects|buckets)/i);
  });

  test("preserves the existing publication guards", async () => {
    const guards = await readFile(
      "supabase/migrations/202608030003_briefing_publication_guards.sql",
      "utf8",
    );
    assert.match(guards, /briefings_publish_guard/);
    assert.match(guards, /published_briefing_item_guard/);
    assert.match(guards, /published_briefing_source_guard/);
    assert.match(guards, /verification_status <> 'verified'/);
  });

  test("revokes direct mutations and stores no raw sensitive payload", async () => {
    const sql = await readFile(migrationPath, "utf8");
    assert.match(sql, /revoke all on public\.briefing_generation_runs from public, anon, authenticated, service_role/i);
    assert.match(sql, /grant select on public\.briefing_generation_runs to authenticated/i);
    assert.doesNotMatch(sql, /raw_prompt|raw_response|raw_error|authorization_header|api_key/i);
    assert.doesNotMatch(sql, /grant (?:insert|update|delete)/i);
  });
});

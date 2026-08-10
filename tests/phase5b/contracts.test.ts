import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const migration = readFileSync("supabase/migrations/202608100001_phase5b_briefing_experience_foundation.sql", "utf8");
const briefingContract = readFileSync("src/lib/admin/briefings.ts", "utf8");

test("new exposed tables enable RLS", () => {
  for (const table of ["notification_preferences", "personalization_preferences", "saved_briefings", "notification_deliveries"]) {
    assert.match(migration, new RegExp(`alter table public\\.${table} enable row level security`, "i"));
  }
});

test("preferences are self-owned and anonymous access is revoked", () => {
  assert.match(migration, /user_id = auth\.uid\(\)/);
  assert.match(migration, /from public, anon, authenticated, service_role/i);
  assert.doesNotMatch(migration, /grant[\s\S]*notification_deliveries[\s\S]*insert/i);
});

test("publication guard requires SEO and approved public media", () => {
  assert.match(migration, /new\.seo_title is null or new\.seo_description is null/);
  assert.match(migration, /visibility = 'public'/);
  assert.match(migration, /publication_status = 'published'/);
});

test("delivery ledger has independent idempotency constraints", () => {
  assert.match(migration, /notification_deliveries_idempotency_unique unique \(idempotency_key\)/);
  assert.match(migration, /notification_deliveries_unique unique \(user_id, briefing_id, channel\)/);
});

test("briefing contract validates canonical, media and metadata boundaries", () => {
  assert.match(briefingContract, /canonicalUrl\.startsWith\("https:\/\/"\)/);
  assert.match(briefingContract, /featuredMediaId && !isBriefingIdentifier/);
  assert.match(briefingContract, /featuredMediaId && !values\.imageAltText/);
  assert.match(briefingContract, /structured_data_type: values\.structuredDataType/);
  assert.doesNotMatch(briefingContract.match(/payload: \{[\s\S]*?\n    \},/)?.[0] ?? "", /publication_status/);
});

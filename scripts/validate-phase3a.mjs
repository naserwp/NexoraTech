import { readFile, readdir } from "node:fs/promises";
import { createHash } from "node:crypto";
import path from "node:path";

const root = process.cwd();
const failures = [];

async function read(relativePath) {
  return readFile(path.join(root, relativePath), "utf8");
}

async function collectFiles(relativeDirectory, extensions) {
  const directory = path.join(root, relativeDirectory);
  const entries = await readdir(directory, { withFileTypes: true });
  const files = [];

  for (const entry of entries) {
    const relativePath = path.join(relativeDirectory, entry.name);
    if (entry.isDirectory()) {
      files.push(...(await collectFiles(relativePath, extensions)));
    } else if (extensions.some((extension) => entry.name.endsWith(extension))) {
      files.push(relativePath);
    }
  }

  return files;
}

function requireMatch(content, pattern, message) {
  if (!pattern.test(content)) failures.push(message);
}

function requireExactList(actual, expected, message) {
  if (
    actual.length !== expected.length ||
    actual.some((value, index) => value !== expected[index])
  ) {
    failures.push(message);
  }
}

function extractEnumValues(content, typeName) {
  const match = content.match(
    new RegExp(
      `create type public\\.${typeName} as enum\\s*\\(([\\s\\S]*?)\\);`,
      "i",
    ),
  );
  if (!match) return [];
  return [...match[1].matchAll(/'([^']+)'/g)].map((value) => value[1]);
}

function extractGrantColumns(content, privilege, tableName) {
  const match = content.match(
    new RegExp(
      `grant ${privilege}\\s*\\(([\\s\\S]*?)\\) on public\\.${tableName} to authenticated`,
      "i",
    ),
  );
  if (!match) return [];
  return match[1]
    .split(",")
    .map((column) => column.trim())
    .filter(Boolean);
}

function normalizeSql(content) {
  return content.replace(/\s+/g, " ").trim();
}

function extractCaseBranch(caseBody, status) {
  const match = caseBody.match(
    new RegExp(
      `when '${status}' then([\\s\\S]*?)(?=\\n\\s*when '|\\n\\s*else)`,
      "i",
    ),
  );
  return match ? normalizeSql(match[1]) : "";
}

function extractCheckConstraint(content, name, nextName) {
  const match = content.match(
    new RegExp(
      `constraint ${name} check\\s*\\(([\\s\\S]*?)\\n\\s*\\),\\n\\s*constraint ${nextName}`,
      "i",
    ),
  );
  return match ? normalizeSql(match[1]) : "";
}

function requireExactSql(actual, expected, message) {
  if (actual !== normalizeSql(expected)) failures.push(message);
}

function exactSqlEquals(actual, expected) {
  return actual === normalizeSql(expected);
}

function extractInlineCheck(content, columnName, nextColumnName) {
  const match = content.match(
    new RegExp(
      `${columnName} [^\\n]+\\s+check\\s*\\(([\\s\\S]*?)\\n\\s*\\),\\n\\s*${nextColumnName}\\b`,
      "i",
    ),
  );
  return match ? normalizeSql(match[1]) : "";
}

function extractFinalCheckConstraint(content, name) {
  const match = content.match(
    new RegExp(
      `constraint ${name} check\\s*\\(([\\s\\S]*?)\\n\\s*\\)\\n\\);`,
      "i",
    ),
  );
  return match ? normalizeSql(match[1]) : "";
}

function extractStatements(content) {
  return content
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/--.*$/gm, "")
    .split(";")
    .map((statement) => normalizeSql(statement))
    .filter(Boolean);
}

function exactListEquals(actual, expected) {
  return (
    actual.length === expected.length &&
    actual.every((value, index) => value === normalizeSql(expected[index]))
  );
}

function sha256(content) {
  return createHash("sha256").update(content).digest("hex");
}

const envExample = await read(".env.example");
const expectedEnv =
  "NEXT_PUBLIC_SUPABASE_URL=\nNEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=\nSUPABASE_SECRET_KEY=\nCRON_SECRET=\nOPENROUTER_API_KEY=\nOPENROUTER_PRIMARY_MODEL=\nOPENROUTER_FALLBACK_MODEL=\nOPENROUTER_SITE_URL=\nOPENROUTER_APP_NAME=\nOPENROUTER_TIMEOUT_MS=\nOPENROUTER_MAX_OUTPUT_TOKENS=\nOPENROUTER_DAILY_REQUEST_LIMIT=\n";
if (envExample.replaceAll("\r\n", "\n") !== expectedEnv) {
  failures.push(".env.example must contain only the approved empty variables.");
}

const openRouterConfig = await read("src/lib/openrouter/config.ts");
const openRouterClient = await read("src/lib/openrouter/client.ts");
const briefingGenerationServer = await read("src/lib/briefing-generation/server.ts");
const briefingGenerationRoute = await read("src/app/api/admin/briefings/generate/route.ts");
if (
  !/typeof window !== ["']undefined["']/.test(openRouterConfig) ||
  !/typeof window !== ["']undefined["']/.test(openRouterClient) ||
  /["']use client["']/.test(openRouterConfig) ||
  /["']use client["']/.test(openRouterClient)
) {
  failures.push("OpenRouter secret-bearing modules must remain server-only.");
}
if (/NEXT_PUBLIC_OPENROUTER/.test(`${envExample}\n${openRouterConfig}\n${openRouterClient}`)) {
  failures.push("OpenRouter configuration must not use a NEXT_PUBLIC_ variable.");
}
if (
  !/typeof window !== ["']undefined["']/.test(briefingGenerationServer) ||
  /["']use client["']/.test(briefingGenerationServer) ||
  !/export const runtime = ["']nodejs["']/.test(briefingGenerationRoute) ||
  !/getApprovedAdminAuthorization\(\)/.test(briefingGenerationRoute) ||
  !/readBoundedJsonBody\(request\)/.test(briefingGenerationRoute)
) {
  failures.push("Briefing generation must remain bounded, authorized, and server-only.");
}

const requiredTables = [
  "profiles",
  "projects",
  "project_milestones",
  "experience_entries",
  "briefings",
  "briefing_items",
  "briefing_sources",
  "contact_submissions",
  "newsletter_subscribers",
  "media_assets",
  "project_media_uploads",
  "briefing_generation_runs",
  "audit_logs",
];

const migrations = (
  await Promise.all(
    (await collectFiles("supabase/migrations", [".sql"])).map((file) => read(file)),
  )
).join("\n");
const projectMediaUploadMigration = await read(
  "supabase/migrations/202608040003_project_media_upload_sessions.sql",
);
const projectMediaUploadIdGrantMigration = await read(
  "supabase/migrations/202608040004_project_media_upload_session_id_grant.sql",
);
const projectMediaCleanupMigration = await read(
  "supabase/migrations/202608070001_project_media_cleanup_jobs.sql",
);
const briefingGenerationMigration = await read(
  "supabase/migrations/202608080001_briefing_generation_runs.sql",
);

for (const [pattern, message] of [
  [/unique \(requested_by, idempotency_key\)/i, "Generation idempotency scope is missing."],
  [/pg_advisory_xact_lock/i, "Generation reservation concurrency lock is missing."],
  [/p_daily_limit > 5/i, "Generation daily maximum is not database-bounded."],
  [/fallback_used = \(attempt_count = 2\)/i, "Generation attempt and fallback metadata can diverge."],
  [/attempt_count <> 2 or fallback_model is not null/i, "Generation fallback attempts do not require a configured fallback."],
  [/requested_by = auth\.uid\(\) and private\.is_approved_admin\(\)/i, "Generation owner RLS is missing."],
  [/revoke all on public\.briefing_generation_runs from public, anon, authenticated, service_role/i, "Generation direct mutation revocation is missing."],
  [/'unverified', 'draft', false, caller_id, caller_id/i, "Generated briefings are not forced to draft and unverified."],
  [/invalid_draft_source/i, "Generated source attribution validation is missing."],
]) {
  requireMatch(briefingGenerationMigration, pattern, message);
}
if ((briefingGenerationMigration.match(/create or replace function public\./gi) ?? []).length !== 3) {
  failures.push("Generation migration must define exactly three public functions.");
}
if (/grant (?:insert|update|delete).*briefing_generation_runs/i.test(briefingGenerationMigration)) {
  failures.push("Generation ledger must not grant direct mutations.");
}
if (/storage\.(?:objects|buckets)/i.test(briefingGenerationMigration)) {
  failures.push("Generation migration must not alter Storage.");
}
const expectedProjectMediaUploadRawSha256 =
  "3bbe0fe4072b21abce25a8d902148a503b63294781bdb4f89bcd7f1199f7b39a";
const expectedProjectMediaUploadStatementHashes = [
  "e6f07d43b5c21db0fbb9a31feac2dc599787763393dd5acbfad80e247eb02ad5",
  "12886250a96145f9e99595e94d78c482460ab0eb16b8d72b5f3b0e92e73266a9",
  "40effea452a4d18333923acd6dca8b07d89244570e33abd0ea094dc63c25349d",
  "c482f958e0b8b25decc7b635751fc8c2988bbd851afbad9898c24bb9a947925a",
  "77beab84498f40550bd790cb3dc073e16b5133bae30aa9c6a4909ae676179f00",
  "eac148a791534d3070f66a9e5daae6c1581053178377e183690ac31354c3a2cd",
  "b5e3b93d934593ef85d3e20816ca87c65211cb5dc1374de74f04394f37d7c7f8",
  "ce8151b4c1e8a4475989860b5ffba8835e4a3198d713dfe941fde341ebdcf418",
  "2fcf1f5701c466b003434cca3461e4a5c72e7485ddae18f5348c88675dbd9d6c",
  "fe52090ba87799514d1db0b3a0294fa384af354e4a6597fd21f4c7a37185bbbf",
  "70f038aa9d41255642da55356ffb420aa7ad033cc9d0e76e0b21f0012ed414b4",
  "dadca4751c08d343a69322f0c9dd89ed88f3bc25fbfdcd83a8125e3cc1b27ef4",
  "d1a33f362cbae3a1b08755f43214d26b1fa14145018413a8856ece4883ceb937",
  "83abfb72e31af39f5a0e2db70596098745f80132f358923df5cf63d4d46a10f1",
  "e1bf90ab9dc7679f40069797603ab1ebaa4c73952b47709142bf2fdae747f236",
  "b4a1ef92ac11f1d12e92290abde2259469577aad2037481b8737e8d920f756f1",
  "f0770c2a18ba0127fe68612393d65fd64cde9d97f7c19bbafae1a971392e006a",
  "a8c951d6afafdaef0963e76db98b2eb919d2a247dfd97fded2ee4515a5acbb76",
  "a99cc98da206ff5779082eeaecfe2835b238b65a1b3837838be48c13de895c9f",
  "9505cacb7c710ed17125fcc6cb3669e8ddca6c8cd8af6a31f6b3cd64604c3098",
];

function hasExactTopLevelStatementScope(content) {
  const statementHashes = extractStatements(content).map(sha256);
  return (
    statementHashes.length === expectedProjectMediaUploadStatementHashes.length &&
    statementHashes.every(
      (hash, index) => hash === expectedProjectMediaUploadStatementHashes[index],
    )
  );
}

if (sha256(projectMediaUploadMigration) !== expectedProjectMediaUploadRawSha256) {
  failures.push(
    "Project-media upload migration bytes differ from the approved migration.",
  );
}
if (!hasExactTopLevelStatementScope(projectMediaUploadMigration)) {
  failures.push(
    "Project-media top-level statements differ from the approved ordered allowlist.",
  );
}

const expectedProjectMediaUploadIdGrantStatements = [
  "begin",
  `grant insert (id)
    on public.project_media_uploads
    to authenticated`,
  "commit",
];

function hasExactUploadIdGrantScope(content) {
  return exactListEquals(
    extractStatements(content),
    expectedProjectMediaUploadIdGrantStatements,
  );
}

if (!hasExactUploadIdGrantScope(projectMediaUploadIdGrantMigration)) {
  failures.push(
    "Project-media upload ID grant migration must contain only the authenticated column-level INSERT grant.",
  );
}

for (const [pattern, message] of [
  [
    /create table public\.project_media_cleanup_jobs[\s\S]*upload_id uuid primary key[\s\S]*references public\.project_media_uploads\(id\)[\s\S]*on delete restrict/i,
    "Cleanup migration must create the separate upload-keyed ledger with ON DELETE RESTRICT.",
  ],
  [
    /alter table public\.project_media_cleanup_jobs enable row level security/i,
    "Cleanup ledger must have RLS enabled.",
  ],
  [
    /revoke all on public\.project_media_cleanup_jobs\s+from public, anon, authenticated, service_role/i,
    "Cleanup ledger direct access must be revoked from browser and service roles.",
  ],
  [
    /for update of cleanup_job, upload skip locked/i,
    "Cleanup claim must use FOR UPDATE SKIP LOCKED.",
  ],
  [
    /join public\.project_media_uploads as upload\s+on upload\.id = cleanup_job\.upload_id[\s\S]*for update of cleanup_job, upload skip locked/i,
    "Cleanup claim must lock and revalidate the current upload lifecycle.",
  ],
  [
    /lease_token = gen_random_uuid\(\)/i,
    "Cleanup claim must generate unpredictable lease tokens.",
  ],
  [
    /p_batch_size < 1 or p_batch_size > 25/i,
    "Cleanup claim batch bounds are missing.",
  ],
  [
    /p_lease_seconds < 30 or p_lease_seconds > 300/i,
    "Cleanup lease bounds are missing.",
  ],
  [
    /if lifecycle_status = 'cleanup_pending'[\s\S]*status = 'completed'[\s\S]*error_code = null/i,
    "Cleanup completion must clear cleanup_pending atomically.",
  ],
  [
    /when p_error_code = 'invalid_private_path'[\s\S]*attempt_count >= 5[\s\S]*permanent_failure/i,
    "Cleanup failure must make malformed paths and exhausted attempts permanent.",
  ],
  [
    /if not lifecycle_is_eligible then[\s\S]*'lifecycle_changed'::public\.project_media_cleanup_error_code/i,
    "Cleanup completion must safely handle a changed lifecycle.",
  ],
  [
    /when 1 then interval '5 minutes'[\s\S]*when 2 then interval '30 minutes'[\s\S]*when 3 then interval '2 hours'[\s\S]*else interval '12 hours'/i,
    "Cleanup retry delays must match the four-delay, five-attempt model.",
  ],
]) {
  requireMatch(projectMediaCleanupMigration, pattern, message);
}

for (const functionName of [
  "claim_project_media_cleanup_jobs",
  "complete_project_media_cleanup",
  "fail_project_media_cleanup",
]) {
  requireMatch(
    projectMediaCleanupMigration,
    new RegExp(
      `revoke all on function public\\.${functionName}[\\s\\S]*?from public, anon, authenticated`,
      "i",
    ),
    `${functionName} must be revoked from browser roles.`,
  );
  requireMatch(
    projectMediaCleanupMigration,
    new RegExp(
      `grant execute on function public\\.${functionName}[\\s\\S]*?to service_role`,
      "i",
    ),
    `${functionName} must be executable only by service_role.`,
  );
}

if (/create policy[\s\S]*project_media_cleanup_jobs/i.test(projectMediaCleanupMigration)) {
  failures.push("Cleanup ledger must not expose a browser-accessible policy.");
}
if (/grant\s+(?:select|insert|update|delete)[\s\S]*to service_role/i.test(projectMediaCleanupMigration)) {
  failures.push("Cleanup migration must not add broad service_role table access.");
}
if (/interval '24 hours'/i.test(projectMediaCleanupMigration)) {
  failures.push("Cleanup migration must not schedule a sixth cleanup attempt.");
}

for (const [name, mutation] of [
  [
    "table-wide authenticated INSERT",
    projectMediaUploadIdGrantMigration.replace(
      "grant insert (id)",
      "grant insert",
    ),
  ],
  [
    "authenticated ID UPDATE",
    projectMediaUploadIdGrantMigration.replace(
      "grant insert (id)",
      "grant update (id)",
    ),
  ],
  [
    "anonymous ID INSERT",
    projectMediaUploadIdGrantMigration.replace(
      "to authenticated",
      "to anon",
    ),
  ],
  [
    "service-role ID INSERT",
    projectMediaUploadIdGrantMigration.replace(
      "to authenticated",
      "to service_role",
    ),
  ],
  [
    "PUBLIC ID INSERT",
    projectMediaUploadIdGrantMigration.replace(
      "to authenticated",
      "to public",
    ),
  ],
  [
    "immutable path UPDATE",
    projectMediaUploadIdGrantMigration.replace(
      "grant insert (id)",
      "grant update (private_source_path)",
    ),
  ],
  [
    "RLS policy change",
    projectMediaUploadIdGrantMigration.replace(
      "commit;",
      'alter policy "project_media_uploads_admin_insert" on public.project_media_uploads with check (true);\n\ncommit;',
    ),
  ],
]) {
  if (mutation === projectMediaUploadIdGrantMigration) {
    failures.push(`Upload ID grant regression fixture did not mutate: ${name}.`);
  } else if (hasExactUploadIdGrantScope(mutation)) {
    failures.push(`Upload ID grant regression was not rejected: ${name}.`);
  }
}

for (const table of requiredTables) {
  requireMatch(
    migrations,
    new RegExp(`create table public\\.${table}\\b`, "i"),
    `Missing table migration for ${table}.`,
  );
  requireMatch(
    migrations,
    new RegExp(`alter table public\\.${table} enable row level security`, "i"),
    `RLS is not enabled for ${table}.`,
  );
}

requireMatch(
  migrations,
  /private\.is_approved_admin\(\)/i,
  "Approved-admin database authorization helper is missing.",
);
requireMatch(
  migrations,
  /briefings_publish_guard/i,
  "Briefing publication guard is missing.",
);
requireMatch(
  migrations,
  /contact_public_insert/i,
  "Narrow contact insert policy is missing.",
);
requireMatch(
  migrations,
  /newsletter_public_insert/i,
  "Narrow newsletter insert policy is missing.",
);

const expectedUploadStatuses = [
  "initialized",
  "uploaded",
  "processing",
  "sanitized",
  "promoting",
  "completed",
  "retryable_failure",
  "terminal_failure",
  "cleanup_pending",
  "expired",
];
const expectedUploadErrorCodes = [
  "storage_unavailable",
  "upload_missing",
  "source_size_invalid",
  "source_type_invalid",
  "source_decode_failed",
  "source_dimensions_invalid",
  "source_pixel_limit_exceeded",
  "sanitization_failed",
  "promotion_failed",
  "integrity_mismatch",
  "database_conflict",
  "processing_lease_expired",
  "private_cleanup_pending",
  "session_expired",
];
const expectedSourceMimeTypes = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/avif",
]);
const expectedErrorCodesByStatus = {
  retryable_failure: new Set([
    "storage_unavailable",
    "upload_missing",
    "sanitization_failed",
    "promotion_failed",
    "database_conflict",
    "processing_lease_expired",
  ]),
  terminal_failure: new Set([
    "source_size_invalid",
    "source_type_invalid",
    "source_decode_failed",
    "source_dimensions_invalid",
    "source_pixel_limit_exceeded",
    "integrity_mismatch",
  ]),
  cleanup_pending: new Set(["private_cleanup_pending"]),
  expired: new Set(["session_expired"]),
};
requireExactList(
  extractEnumValues(projectMediaUploadMigration, "project_media_upload_status"),
  expectedUploadStatuses,
  "Project-media upload status enum is missing, reordered, or changed.",
);
requireExactList(
  extractEnumValues(
    projectMediaUploadMigration,
    "project_media_upload_error_code",
  ),
  expectedUploadErrorCodes,
  "Project-media upload error-code enum is missing, reordered, or changed.",
);

const uploadTableMatch = projectMediaUploadMigration.match(
  /create table public\.project_media_uploads\s*\(([\s\S]*?)\n\s*constraint project_media_uploads_request_idempotency_unique/i,
);
const uploadColumnSection = uploadTableMatch?.[1] ?? "";
const uploadColumns = [
  ...uploadColumnSection.matchAll(/^  ([a-z_][a-z0-9_]*)\s+/gm),
].map((match) => match[1]);
requireExactList(
  uploadColumns,
  [
    "id",
    "requested_by",
    "idempotency_key",
    "status",
    "private_source_path",
    "private_sanitized_path",
    "verified_source_mime_type",
    "verified_source_byte_size",
    "final_mime_type",
    "final_byte_size",
    "width",
    "height",
    "sanitized_sha256",
    "intended_public_path",
    "media_asset_id",
    "error_code",
    "processing_lease_expires_at",
    "expires_at",
    "created_at",
    "updated_at",
    "completed_at",
  ],
  "Project-media upload columns are missing, reordered, or unexpected.",
);

const expectedColumnDefinitions = [
  [/^  id uuid primary key default gen_random_uuid\(\),$/m, "id"],
  [
    /^  requested_by uuid not null\s+references public\.profiles\(id\)\s+on delete restrict,$/m,
    "requested_by",
  ],
  [/^  idempotency_key text not null$/m, "idempotency_key"],
  [
    /^  status public\.project_media_upload_status not null default 'initialized',$/m,
    "status",
  ],
  [/^  private_source_path text not null,$/m, "private_source_path"],
  [/^  private_sanitized_path text not null,$/m, "private_sanitized_path"],
  [/^  verified_source_mime_type text,$/m, "verified_source_mime_type"],
  [/^  verified_source_byte_size bigint,$/m, "verified_source_byte_size"],
  [/^  final_mime_type text,$/m, "final_mime_type"],
  [/^  final_byte_size bigint,$/m, "final_byte_size"],
  [/^  width integer,$/m, "width"],
  [/^  height integer,$/m, "height"],
  [/^  sanitized_sha256 text,$/m, "sanitized_sha256"],
  [/^  intended_public_path text,$/m, "intended_public_path"],
  [
    /^  media_asset_id uuid\s+references public\.media_assets\(id\)\s+on delete restrict,$/m,
    "media_asset_id",
  ],
  [
    /^  error_code public\.project_media_upload_error_code,$/m,
    "error_code",
  ],
  [
    /^  processing_lease_expires_at timestamptz,$/m,
    "processing_lease_expires_at",
  ],
  [
    /^  expires_at timestamptz not null default \(now\(\) \+ interval '24 hours'\),$/m,
    "expires_at",
  ],
  [
    /^  created_at timestamptz not null default now\(\),$/m,
    "created_at",
  ],
  [
    /^  updated_at timestamptz not null default now\(\),$/m,
    "updated_at",
  ],
  [/^  completed_at timestamptz,$/m, "completed_at"],
];
for (const [pattern, column] of expectedColumnDefinitions) {
  requireMatch(
    uploadColumnSection,
    pattern,
    `Project-media column definition changed for ${column}.`,
  );
}

const uploadConstraintNames = [
  ...projectMediaUploadMigration.matchAll(
    /^\s*constraint (project_media_uploads_[a-z0-9_]+)/gm,
  ),
].map((match) => match[1]);
requireExactList(
  uploadConstraintNames,
  [
    "project_media_uploads_request_idempotency_unique",
    "project_media_uploads_private_source_path_unique",
    "project_media_uploads_private_sanitized_path_unique",
    "project_media_uploads_intended_public_path_unique",
    "project_media_uploads_private_source_path_format",
    "project_media_uploads_private_sanitized_path_format",
    "project_media_uploads_source_metadata_consistent",
    "project_media_uploads_final_metadata_consistent",
    "project_media_uploads_final_requires_source",
    "project_media_uploads_state_fields_consistent",
    "project_media_uploads_error_code_compatible",
    "project_media_uploads_processing_lease_consistent",
    "project_media_uploads_expiry_consistent",
    "project_media_uploads_completion_consistent",
  ],
  "Project-media constraint set is missing, reordered, or unexpected.",
);

for (const [pattern, message] of [
  [
    /project_media_uploads_request_idempotency_unique\s+unique\s*\(requested_by,\s*idempotency_key\)/i,
    "Project-media idempotency uniqueness is missing.",
  ],
  [
    /project_media_uploads_private_source_path_unique\s+unique\s*\(private_source_path\)/i,
    "Project-media source-path uniqueness is missing.",
  ],
  [
    /project_media_uploads_private_sanitized_path_unique\s+unique\s*\(private_sanitized_path\)/i,
    "Project-media sanitized-path uniqueness is missing.",
  ],
  [
    /project_media_uploads_intended_public_path_unique\s+unique\s*\(intended_public_path\)/i,
    "Project-media public-path uniqueness is missing.",
  ],
  [
    /project_media_uploads_private_source_path_format[\s\S]*?\^pending\/[\s\S]*?\\\.\(jpg\|png\|webp\|avif\)\$[\s\S]*?split_part\(private_source_path,\s*'\/',\s*2\) = id::text/i,
    "Project-media source-path UUID or extension invariant is missing.",
  ],
  [
    /project_media_uploads_private_sanitized_path_format[\s\S]*?\^pending\/[\s\S]*?\\\.webp\$[\s\S]*?split_part\(private_sanitized_path,\s*'\/',\s*2\) = id::text[\s\S]*?private_sanitized_path <> private_source_path/i,
    "Project-media sanitized-path invariant is missing.",
  ],
  [
    /verified_source_mime_type is not null[\s\S]*?verified_source_byte_size is not null[\s\S]*?verified_source_mime_type in\s*\(\s*'image\/jpeg',\s*'image\/png',\s*'image\/webp',\s*'image\/avif'\s*\)[\s\S]*?verified_source_byte_size between 1 and 8388608/i,
    "Project-media source MIME or byte-size invariant is missing.",
  ],
  [
    /final_mime_type is not null[\s\S]*?final_byte_size is not null[\s\S]*?width is not null[\s\S]*?height is not null[\s\S]*?sanitized_sha256 is not null[\s\S]*?intended_public_path is not null[\s\S]*?final_mime_type = 'image\/webp'[\s\S]*?final_byte_size between 1 and 8388608[\s\S]*?width between 1 and 10000[\s\S]*?height between 1 and 10000[\s\S]*?\(width::bigint \* height::bigint\) <= 40000000/i,
    "Project-media final MIME, byte-size, dimension, or pixel invariant is missing.",
  ],
  [
    /sanitized_sha256 ~ '\^\[0-9a-f\]\{64\}\$'[\s\S]*?intended_public_path\s*=\s*'projects\/'\s*\|\|\s*left\(sanitized_sha256,\s*2\)\s*\|\|\s*'\/'\s*\|\|\s*sanitized_sha256\s*\|\|\s*'\.webp'/i,
    "Project-media SHA-256 path and shard invariant is missing.",
  ],
  [
    /project_media_uploads_final_requires_source[\s\S]*?final_mime_type is null[\s\S]*?final_byte_size is null[\s\S]*?width is null[\s\S]*?height is null[\s\S]*?sanitized_sha256 is null[\s\S]*?intended_public_path is null[\s\S]*?verified_source_mime_type is not null[\s\S]*?verified_source_byte_size is not null/i,
    "Project-media final metadata does not require verified source metadata.",
  ],
  [
    /when 'retryable_failure' then\s*error_code is not null\s*and error_code in\s*\(\s*'storage_unavailable',\s*'upload_missing',\s*'sanitization_failed',\s*'promotion_failed',\s*'database_conflict',\s*'processing_lease_expired'\s*\)/i,
    "Project-media retryable error-code mapping changed.",
  ],
  [
    /when 'terminal_failure' then\s*error_code is not null\s*and error_code in\s*\(\s*'source_size_invalid',\s*'source_type_invalid',\s*'source_decode_failed',\s*'source_dimensions_invalid',\s*'source_pixel_limit_exceeded',\s*'integrity_mismatch'\s*\)/i,
    "Project-media terminal error-code mapping changed.",
  ],
  [
    /when 'cleanup_pending' then\s*error_code is not null\s*and error_code = 'private_cleanup_pending'[\s\S]*?when 'expired' then\s*error_code is not null\s*and error_code = 'session_expired'[\s\S]*?else\s*error_code is null/i,
    "Project-media state-specific or non-failure error mapping changed.",
  ],
  [
    /status in \('processing',\s*'promoting'\)[\s\S]*?processing_lease_expires_at > updated_at[\s\S]*?status not in \('processing',\s*'promoting'\)[\s\S]*?processing_lease_expires_at is null/i,
    "Project-media processing lease invariant is missing.",
  ],
  [
    /expires_at = created_at \+ interval '24 hours'[\s\S]*?status <> 'expired'[\s\S]*?expires_at <= updated_at/i,
    "Project-media expiry invariant is missing.",
  ],
  [
    /status in \('completed',\s*'cleanup_pending'\)[\s\S]*?completed_at >= created_at[\s\S]*?completed_at <= updated_at[\s\S]*?status not in \('completed',\s*'cleanup_pending'\)[\s\S]*?completed_at is null/i,
    "Project-media completion timestamp invariant is missing.",
  ],
]) {
  requireMatch(projectMediaUploadMigration, pattern, message);
}

const sourceMetadataConstraint = extractCheckConstraint(
  projectMediaUploadMigration,
  "project_media_uploads_source_metadata_consistent",
  "project_media_uploads_final_metadata_consistent",
);
requireExactSql(
  sourceMetadataConstraint,
  `(
    verified_source_mime_type is null
    and verified_source_byte_size is null
  )
  or
  (
    verified_source_mime_type is not null
    and verified_source_byte_size is not null
    and verified_source_mime_type in (
      'image/jpeg',
      'image/png',
      'image/webp',
      'image/avif'
    )
    and verified_source_byte_size between 1 and 8388608
  )`,
  "Project-media source metadata CHECK must use exact null-safe pairing.",
);

const finalMetadataConstraint = extractCheckConstraint(
  projectMediaUploadMigration,
  "project_media_uploads_final_metadata_consistent",
  "project_media_uploads_final_requires_source",
);
requireExactSql(
  finalMetadataConstraint,
  `(
    final_mime_type is null
    and final_byte_size is null
    and width is null
    and height is null
    and sanitized_sha256 is null
    and intended_public_path is null
  )
  or
  (
    final_mime_type is not null
    and final_byte_size is not null
    and width is not null
    and height is not null
    and sanitized_sha256 is not null
    and intended_public_path is not null
    and final_mime_type = 'image/webp'
    and final_byte_size between 1 and 8388608
    and width between 1 and 10000
    and height between 1 and 10000
    and (width::bigint * height::bigint) <= 40000000
    and sanitized_sha256 ~ '^[0-9a-f]{64}$'
    and intended_public_path =
      'projects/'
      || left(sanitized_sha256, 2)
      || '/'
      || sanitized_sha256
      || '.webp'
  )`,
  "Project-media final metadata CHECK must use exact null-safe all-or-nothing structure.",
);

const finalRequiresSourceConstraint = extractCheckConstraint(
  projectMediaUploadMigration,
  "project_media_uploads_final_requires_source",
  "project_media_uploads_state_fields_consistent",
);
requireExactSql(
  finalRequiresSourceConstraint,
  `(
    final_mime_type is null
    and final_byte_size is null
    and width is null
    and height is null
    and sanitized_sha256 is null
    and intended_public_path is null
  )
  or (
    verified_source_mime_type is not null
    and verified_source_byte_size is not null
  )`,
  "Project-media final-to-source CHECK must use exact explicit non-null dependency.",
);

const errorCodeConstraint = extractCheckConstraint(
  projectMediaUploadMigration,
  "project_media_uploads_error_code_compatible",
  "project_media_uploads_processing_lease_consistent",
);
requireExactSql(
  errorCodeConstraint,
  `case status
    when 'retryable_failure' then
      error_code is not null
      and error_code in (
        'storage_unavailable',
        'upload_missing',
        'sanitization_failed',
        'promotion_failed',
        'database_conflict',
        'processing_lease_expired'
      )
    when 'terminal_failure' then
      error_code is not null
      and error_code in (
        'source_size_invalid',
        'source_type_invalid',
        'source_decode_failed',
        'source_dimensions_invalid',
        'source_pixel_limit_exceeded',
        'integrity_mismatch'
      )
    when 'cleanup_pending' then
      error_code is not null
      and error_code = 'private_cleanup_pending'
    when 'expired' then
      error_code is not null
      and error_code = 'session_expired'
    else
      error_code is null
  end`,
  "Project-media error-code CHECK must use exact null-safe status mapping.",
);

const expectedMediaAssetHashCheck = `content_sha256 is null
  or content_sha256 ~ '^[0-9a-f]{64}$'`;
const mediaAssetHashCheck =
  projectMediaUploadMigration.match(
    /constraint media_assets_content_sha256_format\s+check\s*\(([\s\S]*?)\n\s*\);/i,
  )?.[1] ?? "";
requireExactSql(
  normalizeSql(mediaAssetHashCheck),
  expectedMediaAssetHashCheck,
  "Media-asset SHA-256 CHECK body changed.",
);

const expectedIdempotencyCheck = `char_length(idempotency_key) between 1 and 128
  and idempotency_key ~ '^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$'`;
const idempotencyCheck = extractInlineCheck(
  projectMediaUploadMigration,
  "idempotency_key",
  "status",
);
requireExactSql(
  idempotencyCheck,
  expectedIdempotencyCheck,
  "Project-media idempotency-key CHECK body changed.",
);

const expectedSourcePathCheck = `private_source_path ~
  '^pending/[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}/[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\\.(jpg|png|webp|avif)$'
  and split_part(private_source_path, '/', 2) = id::text`;
const sourcePathCheck = extractCheckConstraint(
  projectMediaUploadMigration,
  "project_media_uploads_private_source_path_format",
  "project_media_uploads_private_sanitized_path_format",
);
requireExactSql(
  sourcePathCheck,
  expectedSourcePathCheck,
  "Project-media private-source path CHECK body changed.",
);

const expectedSanitizedPathCheck = `private_sanitized_path ~
  '^pending/[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}/[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\\.webp$'
  and split_part(private_sanitized_path, '/', 2) = id::text
  and private_sanitized_path <> private_source_path`;
const sanitizedPathCheck = extractCheckConstraint(
  projectMediaUploadMigration,
  "project_media_uploads_private_sanitized_path_format",
  "project_media_uploads_source_metadata_consistent",
);
requireExactSql(
  sanitizedPathCheck,
  expectedSanitizedPathCheck,
  "Project-media private-sanitized path CHECK body changed.",
);

const expectedStateFieldsCheck = `case status
  when 'initialized' then
    verified_source_mime_type is null
    and verified_source_byte_size is null
    and final_mime_type is null
    and media_asset_id is null
  when 'uploaded' then
    final_mime_type is null
    and media_asset_id is null
  when 'processing' then
    final_mime_type is null
    and media_asset_id is null
  when 'sanitized' then
    verified_source_mime_type is not null
    and final_mime_type is not null
    and media_asset_id is null
  when 'promoting' then
    verified_source_mime_type is not null
    and final_mime_type is not null
    and media_asset_id is null
  when 'completed' then
    verified_source_mime_type is not null
    and final_mime_type is not null
    and media_asset_id is not null
  when 'retryable_failure' then
    media_asset_id is null
  when 'terminal_failure' then
    media_asset_id is null
  when 'cleanup_pending' then
    verified_source_mime_type is not null
    and final_mime_type is not null
    and media_asset_id is not null
  when 'expired' then
    media_asset_id is null
  else false
end`;
const stateFieldsCheck = extractCheckConstraint(
  projectMediaUploadMigration,
  "project_media_uploads_state_fields_consistent",
  "project_media_uploads_error_code_compatible",
);
requireExactSql(
  stateFieldsCheck,
  expectedStateFieldsCheck,
  "Project-media state-fields CHECK body changed.",
);

const expectedLeaseCheck = `(
  status in ('processing', 'promoting')
  and processing_lease_expires_at is not null
  and processing_lease_expires_at > updated_at
)
or
(
  status not in ('processing', 'promoting')
  and processing_lease_expires_at is null
)`;
const leaseCheck = extractCheckConstraint(
  projectMediaUploadMigration,
  "project_media_uploads_processing_lease_consistent",
  "project_media_uploads_expiry_consistent",
);
requireExactSql(
  leaseCheck,
  expectedLeaseCheck,
  "Project-media processing-lease CHECK body changed.",
);

const expectedExpiryCheck = `expires_at = created_at + interval '24 hours'
  and (
    status <> 'expired'
    or expires_at <= updated_at
  )`;
const expiryCheck = extractCheckConstraint(
  projectMediaUploadMigration,
  "project_media_uploads_expiry_consistent",
  "project_media_uploads_completion_consistent",
);
requireExactSql(
  expiryCheck,
  expectedExpiryCheck,
  "Project-media expiry CHECK body changed.",
);

const expectedCompletionCheck = `(
  status in ('completed', 'cleanup_pending')
  and completed_at is not null
  and completed_at >= created_at
  and completed_at <= updated_at
)
or
(
  status not in ('completed', 'cleanup_pending')
  and completed_at is null
)`;
const completionCheck = extractFinalCheckConstraint(
  projectMediaUploadMigration,
  "project_media_uploads_completion_consistent",
);
requireExactSql(
  completionCheck,
  expectedCompletionCheck,
  "Project-media completion CHECK body changed.",
);

const sourceMetadataValid = (sourceMime, sourceSize) =>
  (sourceMime === null && sourceSize === null) ||
  (sourceMime !== null &&
    sourceSize !== null &&
    expectedSourceMimeTypes.has(sourceMime) &&
    sourceSize >= 1 &&
    sourceSize <= 8388608);
const finalMetadataValid = (final) => {
  const values = [
    final.mime,
    final.size,
    final.width,
    final.height,
    final.sha256,
    final.path,
  ];
  if (values.every((value) => value === null)) return true;
  return (
    values.every((value) => value !== null) &&
    final.mime === "image/webp" &&
    final.size >= 1 &&
    final.size <= 8388608 &&
    final.width >= 1 &&
    final.width <= 10000 &&
    final.height >= 1 &&
    final.height <= 10000 &&
    final.width * final.height <= 40000000 &&
    /^[0-9a-f]{64}$/.test(final.sha256) &&
    final.path ===
      `projects/${final.sha256.slice(0, 2)}/${final.sha256}.webp`
  );
};
const finalRequiresSourceValid = (sourceMime, sourceSize, final) =>
  [final.mime, final.size, final.width, final.height, final.sha256, final.path].every(
    (value) => value === null,
  ) ||
  (sourceMime !== null && sourceSize !== null);
const errorCodeValid = (status, errorCode) => {
  const allowed = expectedErrorCodesByStatus[status];
  return allowed ? errorCode !== null && allowed.has(errorCode) : errorCode === null;
};
const regressionHash = "a".repeat(64);
const completeFinalMetadata = {
  mime: "image/webp",
  size: 1024,
  width: 100,
  height: 100,
  sha256: regressionHash,
  path: `projects/aa/${regressionHash}.webp`,
};
const nullFinalMetadata = {
  mime: null,
  size: null,
  width: null,
  height: null,
  sha256: null,
  path: null,
};
const nullSemanticsCounterexamples = [
  ["source MIME without size", sourceMetadataValid("image/jpeg", null)],
  ["source size without MIME", sourceMetadataValid(null, 1024)],
  ["invalid source MIME", sourceMetadataValid("image/gif", 1024)],
  ["zero source size", sourceMetadataValid("image/jpeg", 0)],
  ["negative source size", sourceMetadataValid("image/jpeg", -1)],
  ["oversized source", sourceMetadataValid("image/jpeg", 8388609)],
  [
    "sanitized with only final MIME",
    finalMetadataValid({ ...nullFinalMetadata, mime: "image/webp" }),
  ],
  ...Object.keys(completeFinalMetadata).map((field) => [
    `sanitized with final ${field} missing`,
    finalMetadataValid({ ...completeFinalMetadata, [field]: null }),
  ]),
  [
    "promoting with incomplete final metadata",
    finalMetadataValid({ ...completeFinalMetadata, height: null }),
  ],
  [
    "completed with NULL SHA-256",
    finalMetadataValid({ ...completeFinalMetadata, sha256: null }),
  ],
  [
    "completed with NULL intended public path",
    finalMetadataValid({ ...completeFinalMetadata, path: null }),
  ],
  [
    "completed with NULL final size",
    finalMetadataValid({ ...completeFinalMetadata, size: null }),
  ],
  [
    "completed with NULL width",
    finalMetadataValid({ ...completeFinalMetadata, width: null }),
  ],
  [
    "completed with NULL height",
    finalMetadataValid({ ...completeFinalMetadata, height: null }),
  ],
  [
    "cleanup pending with incomplete final metadata",
    finalMetadataValid({ ...completeFinalMetadata, size: null }),
  ],
  [
    "final metadata without complete source metadata",
    finalRequiresSourceValid("image/jpeg", null, completeFinalMetadata),
  ],
  [
    "final metadata without source MIME",
    finalRequiresSourceValid(null, 1024, completeFinalMetadata),
  ],
  ["retryable failure without error", errorCodeValid("retryable_failure", null)],
  ["terminal failure without error", errorCodeValid("terminal_failure", null)],
  ["cleanup pending without error", errorCodeValid("cleanup_pending", null)],
  ["expired without error", errorCodeValid("expired", null)],
];
for (const [name, accepted] of nullSemanticsCounterexamples) {
  if (accepted) {
    failures.push(`Project-media NULL-semantics regression accepted: ${name}.`);
  }
}

const stateConstraint = projectMediaUploadMigration.match(
  /constraint project_media_uploads_state_fields_consistent check\s*\(\s*case status([\s\S]*?)\n\s*end\s*\n\s*\),/i,
)?.[1];
const expectedStateBranches = {
  initialized:
    "verified_source_mime_type is null and verified_source_byte_size is null and final_mime_type is null and media_asset_id is null",
  uploaded: "final_mime_type is null and media_asset_id is null",
  processing: "final_mime_type is null and media_asset_id is null",
  sanitized:
    "verified_source_mime_type is not null and final_mime_type is not null and media_asset_id is null",
  promoting:
    "verified_source_mime_type is not null and final_mime_type is not null and media_asset_id is null",
  completed:
    "verified_source_mime_type is not null and final_mime_type is not null and media_asset_id is not null",
  retryable_failure: "media_asset_id is null",
  terminal_failure: "media_asset_id is null",
  cleanup_pending:
    "verified_source_mime_type is not null and final_mime_type is not null and media_asset_id is not null",
  expired: "media_asset_id is null",
};
for (const status of expectedUploadStatuses) {
  if (
    extractCaseBranch(stateConstraint ?? "", status) !==
    expectedStateBranches[status]
  ) {
    failures.push(`Project-media state consistency branch changed for ${status}.`);
  }
}

const uploadIndexes = [
  ...projectMediaUploadMigration.matchAll(
    /^create index (project_media_uploads_[a-z0-9_]+)/gm,
  ),
].map((match) => match[1]);
requireExactList(
  uploadIndexes,
  [
    "project_media_uploads_status_expiry_idx",
    "project_media_uploads_processing_lease_idx",
    "project_media_uploads_media_asset_idx",
  ],
  "Project-media supporting index set is missing, reordered, or unexpected.",
);
for (const [pattern, message] of [
  [
    /create index project_media_uploads_status_expiry_idx\s+on public\.project_media_uploads \(status,\s*expires_at\)/i,
    "Project-media status/expiry index changed.",
  ],
  [
    /create index project_media_uploads_processing_lease_idx\s+on public\.project_media_uploads \(processing_lease_expires_at\)\s+where processing_lease_expires_at is not null/i,
    "Project-media active lease index changed.",
  ],
  [
    /create index project_media_uploads_media_asset_idx\s+on public\.project_media_uploads \(media_asset_id\)\s+where media_asset_id is not null/i,
    "Project-media media-asset reference index changed.",
  ],
  [
    /create trigger project_media_uploads_updated_at\s+before update on public\.project_media_uploads\s+for each row execute function private\.set_updated_at\(\)/i,
    "Project-media updated-at trigger changed.",
  ],
]) {
  requireMatch(projectMediaUploadMigration, pattern, message);
}

const lifecyclePolicies = [
  ...projectMediaUploadMigration.matchAll(
    /^create policy "(project_media_uploads_[^"]+)"/gm,
  ),
].map((match) => match[1]);
requireExactList(
  lifecyclePolicies,
  [
    "project_media_uploads_admin_select",
    "project_media_uploads_admin_insert",
    "project_media_uploads_admin_update",
  ],
  "Project-media lifecycle policy set must contain exactly SELECT, INSERT, and UPDATE.",
);
for (const [pattern, message] of [
  [
    /create policy "project_media_uploads_admin_select"\s+on public\.project_media_uploads\s+for select\s+to authenticated\s+using \(private\.is_approved_admin\(\)\)/i,
    "Project-media admin SELECT policy changed.",
  ],
  [
    /create policy "project_media_uploads_admin_insert"\s+on public\.project_media_uploads\s+for insert\s+to authenticated\s+with check \(\s*private\.is_approved_admin\(\)\s+and requested_by = auth\.uid\(\)\s*\)/i,
    "Project-media admin INSERT policy changed.",
  ],
  [
    /create policy "project_media_uploads_admin_update"\s+on public\.project_media_uploads\s+for update\s+to authenticated\s+using \(private\.is_approved_admin\(\)\)\s+with check \(private\.is_approved_admin\(\)\)/i,
    "Project-media admin UPDATE policy changed.",
  ],
]) {
  requireMatch(projectMediaUploadMigration, pattern, message);
}

requireExactList(
  extractGrantColumns(
    projectMediaUploadMigration,
    "insert",
    "project_media_uploads",
  ),
  [
    "requested_by",
    "idempotency_key",
    "private_source_path",
    "private_sanitized_path",
  ],
  "Project-media authenticated INSERT column grant changed.",
);
requireExactList(
  extractGrantColumns(
    projectMediaUploadMigration,
    "update",
    "project_media_uploads",
  ),
  [
    "status",
    "verified_source_mime_type",
    "verified_source_byte_size",
    "final_mime_type",
    "final_byte_size",
    "width",
    "height",
    "sanitized_sha256",
    "intended_public_path",
    "media_asset_id",
    "error_code",
    "processing_lease_expires_at",
    "completed_at",
  ],
  "Project-media authenticated UPDATE column grant changed.",
);
for (const [pattern, message] of [
  [
    /revoke all on public\.project_media_uploads from anon,\s*authenticated,\s*service_role/i,
    "Project-media role revocation changed.",
  ],
  [
    /grant select on public\.project_media_uploads to authenticated/i,
    "Project-media authenticated SELECT grant changed.",
  ],
  [
    /alter table public\.project_media_uploads enable row level security/i,
    "Project-media RLS enablement is missing.",
  ],
  [
    /media_assets_content_sha256_format[\s\S]*?content_sha256 ~ '\^\[0-9a-f\]\{64\}\$'/i,
    "Media-asset SHA-256 constraint changed.",
  ],
  [
    /create unique index media_assets_content_sha256_unique[\s\S]*?where content_sha256 is not null/i,
    "Media-asset partial SHA-256 unique index changed.",
  ],
]) {
  requireMatch(projectMediaUploadMigration, pattern, message);
}
if (/grant[^;]*\bdelete\b[^;]*public\.project_media_uploads/i.test(projectMediaUploadMigration)) {
  failures.push("Project-media upload sessions must not grant DELETE.");
}
if (/create policy "project_media_uploads[^"]*"[\s\S]*?to anon\b/i.test(projectMediaUploadMigration)) {
  failures.push("Project-media upload sessions must not create an anonymous policy.");
}
if (/create policy "project_media_uploads[^"]*"[\s\S]*?to service_role\b/i.test(projectMediaUploadMigration)) {
  failures.push("Project-media upload sessions must not create a service-role policy.");
}
for (const policy of [
  "projects_public_read_published",
  "projects_admin_all",
  "media_public_read_published",
  "media_admin_all",
  "project_media_private_admin_select",
  "project_media_private_admin_insert",
  "project_media_private_admin_update",
  "project_media_private_admin_delete",
  "project_media_public_admin_select",
  "project_media_public_admin_insert",
  "project_media_public_admin_delete",
]) {
  requireMatch(
    migrations,
    new RegExp(`create policy "${policy}"`, "i"),
    `Existing policy ${policy} is missing.`,
  );
}
if (/\bstorage\.(?:buckets|objects)\b/i.test(projectMediaUploadMigration)) {
  failures.push("The upload-session migration must not change Storage objects.");
}

const expectedPrivilegeStatements = [
  `revoke all on public.project_media_uploads
    from anon, authenticated, service_role`,
  "grant select on public.project_media_uploads to authenticated",
  `grant insert (
    requested_by,
    idempotency_key,
    private_source_path,
    private_sanitized_path
  ) on public.project_media_uploads to authenticated`,
  `grant update (
    status,
    verified_source_mime_type,
    verified_source_byte_size,
    final_mime_type,
    final_byte_size,
    width,
    height,
    sanitized_sha256,
    intended_public_path,
    media_asset_id,
    error_code,
    processing_lease_expires_at,
    completed_at
  ) on public.project_media_uploads to authenticated`,
];
const expectedTriggerStatements = [
  `create trigger project_media_uploads_updated_at
    before update on public.project_media_uploads
    for each row execute function private.set_updated_at()`,
];
const expectedPolicyStatements = [
  `create policy "project_media_uploads_admin_select"
    on public.project_media_uploads
    for select
    to authenticated
    using (private.is_approved_admin())`,
  `create policy "project_media_uploads_admin_insert"
    on public.project_media_uploads
    for insert
    to authenticated
    with check (
      private.is_approved_admin()
      and requested_by = auth.uid()
    )`,
  `create policy "project_media_uploads_admin_update"
    on public.project_media_uploads
    for update
    to authenticated
    using (private.is_approved_admin())
    with check (private.is_approved_admin())`,
];
const expectedRlsStatements = [
  "alter table public.project_media_uploads enable row level security",
];

function hasExactPrivilegeScope(content) {
  const statements = extractStatements(content);
  const privilegeStatements = statements.filter((statement) =>
    /^(?:grant|revoke|alter default privileges)\b/i.test(statement),
  );
  const changesOwnership =
    /\balter\s+(?:table|sequence|function|procedure|schema|type)\b[\s\S]*?\bowner\s+to\b/i.test(
      content,
    );
  return (
    exactListEquals(privilegeStatements, expectedPrivilegeStatements) &&
    !changesOwnership
  );
}

function hasExactTriggerScope(content) {
  const statements = extractStatements(content);
  const triggerStatements = statements.filter((statement) =>
    /^create\s+(?:constraint\s+)?trigger\b/i.test(statement),
  );
  const createsCallable =
    /\bcreate\s+(?:or\s+replace\s+)?(?:function|procedure)\b/i.test(content);
  const altersTrigger =
    /\balter\s+table\s+public\.project_media_uploads\b[\s\S]*?\b(?:enable|disable)\s+trigger\b/i.test(
      content,
    );
  return (
    exactListEquals(triggerStatements, expectedTriggerStatements) &&
    !createsCallable &&
    !altersTrigger
  );
}

function hasExactPolicyScope(content) {
  const statements = extractStatements(content);
  const policyStatements = statements.filter((statement) =>
    /^create policy\b/i.test(statement),
  );
  const changesPolicy = /\b(?:alter|drop)\s+policy\b/i.test(content);
  return (
    exactListEquals(policyStatements, expectedPolicyStatements) && !changesPolicy
  );
}

function hasExactRlsScope(content) {
  const statements = extractStatements(content);
  const rlsStatements = statements.filter((statement) =>
    /^alter table public\.project_media_uploads (?:enable|disable|force|no force) row level security$/i.test(
      statement,
    ),
  );
  return exactListEquals(rlsStatements, expectedRlsStatements);
}

if (!hasExactPrivilegeScope(projectMediaUploadMigration)) {
  failures.push(
    "Project-media privilege statements must exactly match the ordered revoke and authenticated grants.",
  );
}
if (!hasExactTriggerScope(projectMediaUploadMigration)) {
  failures.push(
    "Project-media trigger scope must contain only the approved updated-at trigger and no new callable.",
  );
}
if (!hasExactPolicyScope(projectMediaUploadMigration)) {
  failures.push(
    "Project-media policy scope must contain exactly the three approved-admin policies.",
  );
}
if (!hasExactRlsScope(projectMediaUploadMigration)) {
  failures.push(
    "Project-media RLS scope must contain exactly one enablement statement.",
  );
}

function hasExactIdempotencyCheck(content) {
  return exactSqlEquals(
    extractInlineCheck(content, "idempotency_key", "status"),
    expectedIdempotencyCheck,
  );
}

function hasExactSourcePathCheck(content) {
  return exactSqlEquals(
    extractCheckConstraint(
      content,
      "project_media_uploads_private_source_path_format",
      "project_media_uploads_private_sanitized_path_format",
    ),
    expectedSourcePathCheck,
  );
}

function hasExactSanitizedPathCheck(content) {
  return exactSqlEquals(
    extractCheckConstraint(
      content,
      "project_media_uploads_private_sanitized_path_format",
      "project_media_uploads_source_metadata_consistent",
    ),
    expectedSanitizedPathCheck,
  );
}

function hasExactLeaseCheck(content) {
  return exactSqlEquals(
    extractCheckConstraint(
      content,
      "project_media_uploads_processing_lease_consistent",
      "project_media_uploads_expiry_consistent",
    ),
    expectedLeaseCheck,
  );
}

function hasExactExpiryCheck(content) {
  return exactSqlEquals(
    extractCheckConstraint(
      content,
      "project_media_uploads_expiry_consistent",
      "project_media_uploads_completion_consistent",
    ),
    expectedExpiryCheck,
  );
}

function hasExactCompletionCheck(content) {
  return exactSqlEquals(
    extractFinalCheckConstraint(
      content,
      "project_media_uploads_completion_consistent",
    ),
    expectedCompletionCheck,
  );
}

function beforeCommit(content, statement) {
  return content.replace(/\ncommit;\s*$/i, `\n${statement};\n\ncommit;\n`);
}

const staticScopeRegressions = [
  [
    "fragment-matched CHECK with OR TRUE",
    projectMediaUploadMigration.replace(
      "and private_sanitized_path <> private_source_path\n  ),",
      "and private_sanitized_path <> private_source_path\n    or true\n  ),",
    ),
    hasExactSanitizedPathCheck,
  ],
  [
    "weakened lease CHECK",
    projectMediaUploadMigration.replace(
      "and processing_lease_expires_at > updated_at",
      "or processing_lease_expires_at > updated_at",
    ),
    hasExactLeaseCheck,
  ],
  [
    "weakened expiry CHECK",
    projectMediaUploadMigration.replace(
      "or expires_at <= updated_at",
      "or expires_at <= updated_at\n      or true",
    ),
    hasExactExpiryCheck,
  ],
  [
    "weakened completion CHECK",
    projectMediaUploadMigration.replace(
      "and completed_at <= updated_at",
      "and completed_at <= updated_at\n      or true",
    ),
    hasExactCompletionCheck,
  ],
  [
    "expanded idempotency limit",
    projectMediaUploadMigration.replace(
      "char_length(idempotency_key) between 1 and 128",
      "char_length(idempotency_key) between 1 and 129",
    ),
    hasExactIdempotencyCheck,
  ],
  [
    "removed source path-to-UUID match",
    projectMediaUploadMigration.replace(
      "\n    and split_part(private_source_path, '/', 2) = id::text",
      "",
    ),
    hasExactSourcePathCheck,
  ],
  [
    "service-role grant after revoke",
    beforeCommit(
      projectMediaUploadMigration,
      "grant select on public.project_media_uploads to service_role",
    ),
    hasExactPrivilegeScope,
  ],
  [
    "anonymous grant after revoke",
    beforeCommit(
      projectMediaUploadMigration,
      "grant select on public.project_media_uploads to anon",
    ),
    hasExactPrivilegeScope,
  ],
  [
    "unexpected schema grant",
    beforeCommit(
      projectMediaUploadMigration,
      "grant usage on schema public to authenticated",
    ),
    hasExactPrivilegeScope,
  ],
  [
    "unexpected sequence grant",
    beforeCommit(
      projectMediaUploadMigration,
      "grant usage on all sequences in schema public to authenticated",
    ),
    hasExactPrivilegeScope,
  ],
  [
    "unexpected function grant",
    beforeCommit(
      projectMediaUploadMigration,
      "grant execute on function private.set_updated_at() to authenticated",
    ),
    hasExactPrivilegeScope,
  ],
  [
    "additional lifecycle trigger",
    beforeCommit(
      projectMediaUploadMigration,
      "create trigger project_media_uploads_unapproved before insert on public.project_media_uploads for each row execute function private.set_updated_at()",
    ),
    hasExactTriggerScope,
  ],
  [
    "additional lifecycle policy",
    beforeCommit(
      projectMediaUploadMigration,
      'create policy "project_media_uploads_unapproved" on public.project_media_uploads for select to public using (true)',
    ),
    hasExactPolicyScope,
  ],
  [
    "DELETE privilege",
    beforeCommit(
      projectMediaUploadMigration,
      "grant delete on public.project_media_uploads to authenticated",
    ),
    hasExactPrivilegeScope,
  ],
  [
    "later RLS disablement",
    beforeCommit(
      projectMediaUploadMigration,
      "alter table public.project_media_uploads disable row level security",
    ),
    hasExactRlsScope,
  ],
  [
    "dropped CHECK constraint",
    beforeCommit(
      projectMediaUploadMigration,
      "alter table public.project_media_uploads drop constraint project_media_uploads_source_metadata_consistent",
    ),
    hasExactTopLevelStatementScope,
  ],
  [
    "dropped foreign key",
    beforeCommit(
      projectMediaUploadMigration,
      "alter table public.project_media_uploads drop constraint project_media_uploads_requested_by_fkey",
    ),
    hasExactTopLevelStatementScope,
  ],
  [
    "foreign key without ON DELETE RESTRICT",
    projectMediaUploadMigration.replace(
      "requested_by uuid not null\n    references public.profiles(id)\n    on delete restrict,",
      "requested_by uuid not null\n    references public.profiles(id)\n    on delete no action,",
    ),
    hasExactTopLevelStatementScope,
  ],
  [
    "dropped required index",
    beforeCommit(
      projectMediaUploadMigration,
      "drop index public.project_media_uploads_status_expiry_idx",
    ),
    hasExactTopLevelStatementScope,
  ],
  [
    "differently named extra lifecycle index",
    beforeCommit(
      projectMediaUploadMigration,
      "create index unapproved_upload_status_idx on public.project_media_uploads (status)",
    ),
    hasExactTopLevelStatementScope,
  ],
  [
    "dropped approved trigger",
    beforeCommit(
      projectMediaUploadMigration,
      "drop trigger project_media_uploads_updated_at on public.project_media_uploads",
    ),
    hasExactTopLevelStatementScope,
  ],
  [
    "disabled approved trigger",
    beforeCommit(
      projectMediaUploadMigration,
      "alter table public.project_media_uploads disable trigger project_media_uploads_updated_at",
    ),
    hasExactTopLevelStatementScope,
  ],
  [
    "dropped trigger function with CASCADE",
    beforeCommit(
      projectMediaUploadMigration,
      "drop function private.set_updated_at() cascade",
    ),
    hasExactTopLevelStatementScope,
  ],
  [
    "altered lifecycle column type",
    beforeCommit(
      projectMediaUploadMigration,
      "alter table public.project_media_uploads alter column final_byte_size type numeric",
    ),
    hasExactTopLevelStatementScope,
  ],
  [
    "altered lifecycle column default",
    beforeCommit(
      projectMediaUploadMigration,
      "alter table public.project_media_uploads alter column status set default 'uploaded'",
    ),
    hasExactTopLevelStatementScope,
  ],
  [
    "weakened lifecycle column nullability",
    beforeCommit(
      projectMediaUploadMigration,
      "alter table public.project_media_uploads alter column private_source_path drop not null",
    ),
    hasExactTopLevelStatementScope,
  ],
  [
    "weakened source metadata CHECK",
    projectMediaUploadMigration.replace(
      "and verified_source_byte_size between 1 and 8388608",
      "or verified_source_byte_size between 1 and 8388608",
    ),
    hasExactTopLevelStatementScope,
  ],
  [
    "weakened final metadata CHECK",
    projectMediaUploadMigration.replace(
      "and final_byte_size between 1 and 8388608",
      "or final_byte_size between 1 and 8388608",
    ),
    hasExactTopLevelStatementScope,
  ],
  [
    "removed final-to-source dependency",
    projectMediaUploadMigration.replace(
      "constraint project_media_uploads_final_requires_source check (",
      "constraint project_media_uploads_final_requires_source check (true or",
    ),
    hasExactTopLevelStatementScope,
  ],
  [
    "removed required error-code guard",
    projectMediaUploadMigration.replace(
      "when 'retryable_failure' then\n        error_code is not null",
      "when 'retryable_failure' then\n        error_code is null or error_code is not null",
    ),
    hasExactTopLevelStatementScope,
  ],
  [
    "weakened state CHECK",
    projectMediaUploadMigration.replace(
      "when 'expired' then\n        media_asset_id is null\n      else false",
      "when 'expired' then\n        media_asset_id is null\n      when 'initialized' then true\n      else false",
    ),
    hasExactTopLevelStatementScope,
  ],
  [
    "broad authenticated table grant",
    beforeCommit(
      projectMediaUploadMigration,
      "grant all privileges on public.project_media_uploads to authenticated",
    ),
    hasExactTopLevelStatementScope,
  ],
  [
    "PUBLIC lifecycle grant",
    beforeCommit(
      projectMediaUploadMigration,
      "grant select on public.project_media_uploads to public",
    ),
    hasExactTopLevelStatementScope,
  ],
  [
    "role-membership grant",
    beforeCommit(
      projectMediaUploadMigration,
      "grant authenticated to service_role",
    ),
    hasExactTopLevelStatementScope,
  ],
  [
    "lifecycle ownership change",
    beforeCommit(
      projectMediaUploadMigration,
      "alter table public.project_media_uploads owner to service_role",
    ),
    hasExactTopLevelStatementScope,
  ],
  [
    "lifecycle default-privilege change",
    beforeCommit(
      projectMediaUploadMigration,
      "alter default privileges in schema public grant select on tables to service_role",
    ),
    hasExactTopLevelStatementScope,
  ],
  [
    "altered lifecycle policy",
    beforeCommit(
      projectMediaUploadMigration,
      'alter policy "project_media_uploads_admin_select" on public.project_media_uploads using (true)',
    ),
    hasExactTopLevelStatementScope,
  ],
  [
    "dropped lifecycle policy",
    beforeCommit(
      projectMediaUploadMigration,
      'drop policy "project_media_uploads_admin_select" on public.project_media_uploads',
    ),
    hasExactTopLevelStatementScope,
  ],
];

for (const [name, mutatedMigration, validator] of staticScopeRegressions) {
  if (mutatedMigration === projectMediaUploadMigration) {
    failures.push(`Project-media regression fixture did not mutate: ${name}.`);
  } else if (validator(mutatedMigration)) {
    failures.push(`Project-media static regression was not rejected: ${name}.`);
  }
}

const browserClient = await read("src/lib/supabase/browser.ts");
if (/SUPABASE_SECRET_KEY/.test(browserClient)) {
  failures.push("The browser client references the secret credential.");
}

for (const file of [
  "src/lib/supabase/server.ts",
  "src/lib/supabase/admin.ts",
  "src/lib/auth/require-admin.ts",
]) {
  requireMatch(await read(file), /import "server-only";/, `${file} is not server-only.`);
}

const publicFiles = await collectFiles("src", [".ts", ".tsx", ".js", ".jsx"]);
for (const file of publicFiles) {
  const content = await read(file);
  if (/href\s*=\s*["']#["']/.test(content)) failures.push(`Dead # link in ${file}.`);
  if (/\bComing Soon\b/i.test(content)) failures.push(`Coming Soon text in ${file}.`);
}

const scanFiles = [
  ...publicFiles,
  ...(await collectFiles("supabase", [".sql"])),
  ".env.example",
];
const secretPatterns = [
  /(?:sk|pk)_(?:live|test)_[A-Za-z0-9]{16,}/,
  /gh[pousr]_[A-Za-z0-9_]{20,}/,
  /eyJ[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{10,}/,
  /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/,
];

for (const file of scanFiles) {
  const content = await read(file);
  for (const pattern of secretPatterns) {
    if (pattern.test(content)) failures.push(`Potential secret detected in ${file}.`);
  }
}

if (failures.length > 0) {
  console.error("Phase 3A validation failed:");
  for (const failure of failures) console.error(`- ${failure}`);
  process.exitCode = 1;
} else {
  console.log(
    `Static validation passed: ${requiredTables.length} tables, lifecycle structure, RLS/grant boundaries, server boundaries, public-link checks, and secret-pattern checks. PostgreSQL parser acceptance, target migration ordering, live catalog definitions, effective role membership and inheritance, and live RLS or BYPASSRLS behavior remain unproven.`,
  );
}

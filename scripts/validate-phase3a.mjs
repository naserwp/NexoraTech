import { readFile, readdir } from "node:fs/promises";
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

const envExample = await read(".env.example");
const expectedEnv =
  "NEXT_PUBLIC_SUPABASE_URL=\nNEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=\nSUPABASE_SECRET_KEY=\n";
if (envExample.replaceAll("\r\n", "\n") !== expectedEnv) {
  failures.push(".env.example must contain only the three approved empty variables.");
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
  "audit_logs",
];

const migrations = (
  await Promise.all(
    (await collectFiles("supabase/migrations", [".sql"])).map((file) => read(file)),
  )
).join("\n");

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
    `Phase 3A validation passed: ${requiredTables.length} tables, RLS coverage, server boundaries, public-link checks, and secret-pattern checks.`,
  );
}

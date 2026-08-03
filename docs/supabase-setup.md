# Supabase setup and operations

This document is an internal developer handoff. It is not a Next.js route and is not published by the website.

## Project setup

1. Create separate Supabase projects for development and production.
2. In each Supabase dashboard, enable email authentication and require email confirmation. Enable MFA for administrator accounts.
3. Keep the service-role key server-side. Never place it in a variable prefixed with `NEXT_PUBLIC_`.
4. Copy the three variable names from `.env.example` into `.env.local` for local development and into the matching Vercel environment. Supply real values only in those private settings.
5. Apply the migrations in `supabase/migrations` in filename order.

The public website continues to use the existing typed local content until a later phase explicitly connects its routes to Supabase.

## Required environment variables

- `NEXT_PUBLIC_SUPABASE_URL`: Supabase project URL; safe for browser clients.
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`: browser-safe publishable key; authorization still depends on RLS.
- `SUPABASE_SECRET_KEY`: privileged secret key. Use only in trusted server code.

The application intentionally returns `null` from its client factories when the public configuration is absent. Existing public routes therefore build and render without Supabase credentials. The `/admin` foundation returns a not-found response until valid credentials and an approved administrator session exist.

## Migration workflow

For local development, install the official Supabase CLI separately or use it through `npx`, link only to the intended development project, and run migrations in order. Review generated SQL before applying it. Do not use database reset commands against a shared or production project.

For production:

1. Create a current database backup.
2. Review the pending migration diff and target project reference.
3. Apply the versioned migrations through the Supabase migration workflow.
4. Verify RLS, grants, publication guards, and an authenticated administrator session.
5. Run a read-only public check to confirm draft and private rows remain inaccessible.

Do not edit already-applied migration files. Add a new timestamped migration for every later schema change.

## Authorization and RLS model

Supabase Auth establishes identity. Authorization is enforced in Postgres:

- `private.is_approved_admin()` requires the authenticated user to have a matching `profiles` row with `role = 'admin'` and `status = 'approved'`.
- Public roles can select only published projects, anonymous experience, verified published briefings and their verified children, and published public media.
- Contact submissions and newsletter records cannot be publicly selected.
- Public inserts expose only a narrow set of columns and must satisfy database constraints and RLS checks.
- Draft, review, scheduled, archived, administrative, and audit data remain private.
- The Next.js `/admin` gate independently verifies the user server-side and checks the approved profile. Browser state or an email string is never sufficient.

The secret key provides privileged access and must be treated as capable of bypassing RLS. Its client is isolated in `src/lib/supabase/admin.ts`, marked server-only, and should be used only when a later server workflow genuinely requires elevated access.

## First administrator

Bootstrap the first administrator manually:

1. Create the administrator in Supabase Authentication and complete email verification and MFA enrollment.
2. Copy that user's UUID from Authentication. Verify the UUID and target project before proceeding.
3. In the Supabase SQL editor for the correct project, insert the profile using the UUID:

```sql
insert into public.profiles (
  id,
  display_name,
  role,
  status,
  approved_at
) values (
  '<verified-auth-user-uuid>',
  '<administrator-display-name>',
  'admin',
  'approved',
  now()
);
```

Do not identify administrators by a hardcoded email in application code. After the first administrator exists, later approvals should be performed through a reviewed server-side workflow and recorded in `audit_logs`.

## Input protection

Database constraints and `src/lib/validation/public-input.ts` provide normalization, length, consent, honeypot, and integration contracts. Before public forms write to Supabase, a later phase must add server endpoints with durable rate limiting, request fingerprinting, spam controls, and generic duplicate responses. No CAPTCHA provider is configured in this phase.

Newsletter email uniqueness provides duplicate handling at the database boundary. Server code should treat a duplicate subscription as an idempotent success without disclosing whether an address is already stored.

## Backup and rollback

- Enable Supabase production backups and confirm the retention policy before launch.
- Take a backup before each production migration.
- Prefer forward-fix migrations. For a reversible change, prepare and review a separate compensating migration.
- Never run destructive reset, truncate, or drop commands against production.
- If a migration must be rolled back, pause writes, restore from the verified backup or apply the reviewed compensating migration, then re-run security checks.

## Manual Supabase tasks

Naser must:

- create development and production Supabase projects;
- configure authentication, email confirmation, MFA, allowed redirect URLs, and site URL;
- enter the private environment values locally and in Vercel;
- apply and verify migrations;
- create and approve the first administrator by UUID;
- enable and verify backups;
- configure private and public Storage buckets and their policies in a later media phase;
- review auth and database logs before launch.

## Later Vercel configuration

Add the three environment variables to the correct Vercel project and scopes. Keep preview and production Supabase projects separate. Redeploy after variable changes, confirm `/admin` remains protected, and never expose the secret key in client bundles or logs.

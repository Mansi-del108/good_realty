# Production storage setup

The filesystem store remains available for local development. In `NODE_ENV=production` or whenever the app runs on Vercel (`VERCEL=1`), application state is stored in the `good_realty_app_state` Supabase Postgres table, and media uploads are stored in the private `good-realty-media` Supabase Storage bucket. There is no production filesystem fallback or temporary-file persistence.

The JSONB row preserves the existing application `Store` shape, including the custom authentication/session data and listing/admin workflows. It is protected by RLS and server-side access using the Supabase secret key. Writes use a version check so concurrent updates cannot silently replace newer state. A version conflict fails the request rather than losing data.

## Required environment variables

Set these in Vercel for each environment that serves the application:

- `SUPABASE_URL`
- `SUPABASE_SECRET_KEY` — server-only; never use a `NEXT_PUBLIC_` prefix

The existing `SUPABASE_PUBLISHABLE_KEY`, `NEXT_PUBLIC_SUPABASE_URL`, and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` remain in use by the existing Supabase Auth/client integrations. They do not grant access to the application-state table.

## One-time setup

1. Apply `supabase/migrations/012_vercel_persistent_storage.sql` to the intended Supabase project (for example, using the Supabase SQL Editor). This creates the RLS-protected state table and a private bucket with the existing 25 MB upload limit and supported MIME types.
2. From the repository root, set `SUPABASE_URL` and `SUPABASE_SECRET_KEY` for the intended Supabase project, then run:

   ```powershell
   node scripts/import-local-store-to-supabase.mjs .data/store.json
   ```

   The script imports the specified local store and files from its sibling `media` directory. It refuses to overwrite an existing state row and fails if any recorded local media file is missing. Review the source data and secure any demo accounts before importing it into production.
3. Confirm the imported state and media in Supabase, then deploy the application to Vercel with the server-side variables configured.
4. Build and deploy from the repository root with `npm run build`. The data-backed routes are dynamic and access Supabase at request time rather than during static generation.

Do not expose `SUPABASE_SECRET_KEY` to browser code. Do not make `good-realty-media` public: media continues to pass through `/api/v1/media/[id]`, which enforces the existing public-listing, owner, admin, and membership authorization checks.

## Local development

Outside production and Vercel, reads and writes continue to use `.data/store.json` and `.data/media/`. The production migration script is a separate, explicit operation and is not run by the app or build.

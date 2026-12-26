# Local and production storage status

Local development continues to use `.data/store.json` and `.data/media/`. Production uses Supabase Postgres for the versioned application-state row and a private Supabase Storage bucket for uploaded media. The application selects the production adapters when `NODE_ENV=production` or `VERCEL=1`; it does not fall back to local disk if Supabase is unavailable.

Migration `supabase/migrations/012_vercel_persistent_storage.sql` creates the state table and private media bucket. `scripts/import-local-store-to-supabase.mjs` imports the local state and media without overwriting an existing state row.

No remote database was changed as part of this code change. Apply the migration and run the import with the intended Supabase project before deploying. See [PRODUCTION-STORAGE.md](./PRODUCTION-STORAGE.md).

# Database architecture

The Next.js application uses two storage adapters:

- Local development stores the application state in `.data/store.json` and uploaded files in `.data/media/`.
- Production stores the current application state as a versioned JSONB row in Supabase Postgres and media objects in the private `good-realty-media` Supabase Storage bucket.

The JSONB database row preserves the existing `Store` model and the current authentication, listing, review, membership, and admin workflows while removing dependence on writable deployment disk. Updates use a version check to avoid silently overwriting another request's changes. A conflicting write returns an error for the request to be retried.

Apply `supabase/migrations/012_vercel_persistent_storage.sql` and import the authoritative local state before enabling production traffic. See [PRODUCTION-STORAGE.md](./PRODUCTION-STORAGE.md) for environment variables and migration steps. The existing relational Supabase tables remain separate; this storage change does not migrate or alter their policies.

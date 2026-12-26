# Supabase integration status

The application uses the existing Supabase client helpers for Supabase Auth-related endpoints. Its existing custom authentication, sessions, dashboards, listings, enquiries, and admin workflow continue to use the `Store` model.

For production persistence, that model is now stored as a versioned JSONB row in Supabase Postgres. Uploaded listing and verification media use a private Supabase Storage bucket and continue to be served through the existing authorization-aware media API route. Local development retains `.data/store.json` and `.data/media/`.

Required production configuration and the one-time data migration are documented in [PRODUCTION-STORAGE.md](./PRODUCTION-STORAGE.md). The migration has not been applied to a remote project by this code change.

-- 001_profiles.sql
-- User profiles linked to Supabase auth.users

CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name text NOT NULL,
  email text NOT NULL UNIQUE,
  phone text UNIQUE,
  role text NOT NULL DEFAULT 'BUYER' CHECK (role IN ('BUYER', 'OWNER', 'ADMIN')),
  avatar_url text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS profiles_role_idx ON public.profiles(role);
CREATE INDEX IF NOT EXISTS profiles_email_lower_idx ON public.profiles(lower(email));

-- Good Realty Marketplace — Migration 002
-- Reconciles 001_marketplace_schema.sql with full PRD & enterprise requirements:
-- 1) Missing normalized tables (profiles, seller_verifications, property_amenities,
--    property_documents, notifications, notification_preferences, membership_applications,
--    sessions, password_resets, otp_challenges, platform_settings)
-- 2) Missing columns & constraints (₹5 Cr floor, RERA-or-reason, private consent, configuration, furnishing)
-- 3) Append-only audit_log enforcement trigger
-- 4) Complete Row Level Security (RLS) policies across every table
-- 5) Launch NCR cities & localities seed data

BEGIN;

-- ============================================================================
-- 1. EXTEND EXISTING TABLES FROM 001_marketplace_schema.sql
-- ============================================================================

ALTER TABLE users
  ADD COLUMN IF NOT EXISTS auth_user_id uuid UNIQUE,
  ADD COLUMN IF NOT EXISTS password_hash text,
  ADD COLUMN IF NOT EXISTS city text,
  ADD COLUMN IF NOT EXISTS seller_type text CHECK (seller_type IN ('owner', 'broker')),
  ADD COLUMN IF NOT EXISTS suspended boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS verified boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS two_factor_enabled boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS two_factor_secret text,
  ADD COLUMN IF NOT EXISTS admin_sub_role text CHECK (admin_sub_role IN ('super_admin', 'moderator', 'client_advisor', 'content_editor'));

ALTER TABLE user_roles DROP CONSTRAINT IF EXISTS user_roles_role_check;
ALTER TABLE user_roles
  ADD CONSTRAINT user_roles_role_check
  CHECK (role IN ('buyer', 'lister', 'owner', 'broker', 'member', 'admin'));

ALTER TABLE listings
  ADD COLUMN IF NOT EXISTS configuration text,
  ADD COLUMN IF NOT EXISTS furnishing text,
  ADD COLUMN IF NOT EXISTS price_per_sqft numeric,
  ADD COLUMN IF NOT EXISTS private_consent boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS admin_feedback text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS rejection_reason text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS approved_at timestamptz,
  ADD COLUMN IF NOT EXISTS deleted_at timestamptz,
  ADD COLUMN IF NOT EXISTS view_count integer NOT NULL DEFAULT 0;

-- Enforce ₹5 Crore (50,000,000 INR) floor explicitly as named constraint
ALTER TABLE listings DROP CONSTRAINT IF EXISTS listings_price_floor_5cr;
ALTER TABLE listings
  ADD CONSTRAINT listings_price_floor_5cr CHECK (price >= 50000000);

-- Enforce RERA ID or explicit explanation when submitting / live
ALTER TABLE listings DROP CONSTRAINT IF EXISTS listings_rera_or_reason;
ALTER TABLE listings
  ADD CONSTRAINT listings_rera_or_reason CHECK (
    status = 'draft'
    OR length(trim(coalesce(rera_id, ''))) > 0
    OR length(trim(coalesce(no_rera_reason, ''))) >= 10
  );

-- Enforce seller consent when marking a listing as private
ALTER TABLE listings DROP CONSTRAINT IF EXISTS listings_private_requires_consent;
ALTER TABLE listings
  ADD CONSTRAINT listings_private_requires_consent CHECK (
    visibility <> 'private' OR private_consent = true
  );

ALTER TABLE listing_media
  ADD COLUMN IF NOT EXISTS category text NOT NULL DEFAULT 'photo' CHECK (category IN ('photo', 'floor_plan', 'video')),
  ADD COLUMN IF NOT EXISTS alt_text text;

ALTER TABLE enquiries
  ADD COLUMN IF NOT EXISTS buyer_name text,
  ADD COLUMN IF NOT EXISTS buyer_phone text,
  ADD COLUMN IF NOT EXISTS buyer_email text,
  ADD COLUMN IF NOT EXISTS assigned_advisor_id uuid REFERENCES users(id),
  ADD COLUMN IF NOT EXISTS reply_note text,
  ADD COLUMN IF NOT EXISTS utm_source text,
  ADD COLUMN IF NOT EXISTS utm_medium text,
  ADD COLUMN IF NOT EXISTS utm_campaign text;

ALTER TABLE viewings
  ADD COLUMN IF NOT EXISTS buyer_name text,
  ADD COLUMN IF NOT EXISTS buyer_phone text,
  ADD COLUMN IF NOT EXISTS details text,
  ADD COLUMN IF NOT EXISTS assigned_advisor_id uuid REFERENCES users(id),
  ADD COLUMN IF NOT EXISTS cancel_reason text;

ALTER TABLE memberships
  ADD COLUMN IF NOT EXISTS created_at timestamptz NOT NULL DEFAULT now(),
  ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();

-- ============================================================================
-- 2. ADDITIONAL NORMALIZED TABLES REQUIRED BY PRD
-- ============================================================================

CREATE TABLE IF NOT EXISTS profiles (
  id uuid PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  full_name text NOT NULL,
  preferred_city text,
  preferred_budget_min bigint CHECK (preferred_budget_min IS NULL OR preferred_budget_min >= 50000000),
  preferred_budget_max bigint,
  preferred_types text[] NOT NULL DEFAULT '{}',
  avatar_url text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS seller_verifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind text NOT NULL CHECK (kind IN ('owner', 'broker')),
  rera_id text NOT NULL DEFAULT '',
  documents text[] NOT NULL DEFAULT '{}',
  status text NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'APPROVED', 'REJECTED')),
  reason text NOT NULL DEFAULT '',
  reviewed_by uuid REFERENCES users(id),
  reviewed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS seller_verifications_user_idx ON seller_verifications(user_id, status);

CREATE TABLE IF NOT EXISTS property_amenities (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  listing_id uuid NOT NULL REFERENCES listings(id) ON DELETE CASCADE,
  amenity_name text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (listing_id, amenity_name)
);

CREATE TABLE IF NOT EXISTS property_documents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  listing_id uuid NOT NULL REFERENCES listings(id) ON DELETE CASCADE,
  uploaded_by uuid NOT NULL REFERENCES users(id),
  document_type text NOT NULL CHECK (document_type IN ('ownership_proof', 'authority_letter', 'rera_certificate', 'floor_plan', 'other')),
  object_key text NOT NULL UNIQUE,
  file_name text NOT NULL,
  media_type text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS membership_applications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  tier text NOT NULL,
  budget_band text NOT NULL,
  cities text[] NOT NULL DEFAULT '{}',
  purpose text NOT NULL DEFAULT '',
  timeline text NOT NULL DEFAULT '',
  referral_source text NOT NULL DEFAULT '',
  stage text NOT NULL DEFAULT 'APPLICATION' CHECK (stage IN ('APPLICATION', 'CALL_BOOKED', 'APPROVED', 'PAYMENT_LINK_SENT', 'PAID', 'ACTIVE', 'RENEWAL_DUE', 'REJECTED')),
  payment_link_url text,
  payment_reference text UNIQUE,
  relationship_manager_id uuid REFERENCES users(id),
  reviewed_by uuid REFERENCES users(id),
  review_notes text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS membership_applications_user_idx ON membership_applications(user_id, stage);

CREATE TABLE IF NOT EXISTS notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  channel text NOT NULL DEFAULT 'in_app' CHECK (channel IN ('in_app', 'email', 'whatsapp', 'sms')),
  event_type text NOT NULL,
  title text NOT NULL,
  body text NOT NULL,
  link text,
  delivery_status text NOT NULL DEFAULT 'pending' CHECK (delivery_status IN ('pending', 'sent', 'failed', 'skipped_mock')),
  read_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS notifications_user_unread_idx ON notifications(user_id, read_at, created_at DESC);

CREATE TABLE IF NOT EXISTS notification_preferences (
  user_id uuid PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  email_enabled boolean NOT NULL DEFAULT true,
  whatsapp_enabled boolean NOT NULL DEFAULT true,
  sms_enabled boolean NOT NULL DEFAULT true,
  saved_search_frequency text NOT NULL DEFAULT 'daily' CHECK (saved_search_frequency IN ('instant', 'daily', 'weekly', 'off')),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash text NOT NULL UNIQUE,
  scope text NOT NULL DEFAULT 'app' CHECK (scope IN ('app', 'admin')),
  user_agent text,
  ip_address text,
  expires_at timestamptz NOT NULL,
  revoked_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS sessions_user_idx ON sessions(user_id, scope, expires_at);

CREATE TABLE IF NOT EXISTS password_resets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash text NOT NULL UNIQUE,
  expires_at timestamptz NOT NULL,
  used_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS otp_challenges (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  identifier text NOT NULL,
  channel text NOT NULL CHECK (channel IN ('email', 'sms')),
  purpose text NOT NULL CHECK (purpose IN ('signup', 'login', 'phone_verify', 'admin_2fa')),
  code_hash text NOT NULL,
  attempts integer NOT NULL DEFAULT 0,
  expires_at timestamptz NOT NULL,
  verified_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS otp_challenges_lookup_idx ON otp_challenges(identifier, purpose, expires_at DESC);

CREATE TABLE IF NOT EXISTS platform_settings (
  key text PRIMARY KEY,
  value jsonb NOT NULL,
  updated_by uuid REFERENCES users(id),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- ============================================================================
-- 3. APPEND-ONLY AUDIT LOG TRIGGER & UPDATED_AT TRIGGER
-- ============================================================================

CREATE OR REPLACE FUNCTION prevent_audit_log_mutation()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'audit_log is append-only; updates and deletes are prohibited';
END;
$$;

DROP TRIGGER IF EXISTS trg_audit_log_immutable ON audit_log;
CREATE TRIGGER trg_audit_log_immutable
  BEFORE UPDATE OR DELETE ON audit_log
  FOR EACH ROW
  EXECUTE FUNCTION prevent_audit_log_mutation();

CREATE OR REPLACE FUNCTION touch_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_listings_updated_at ON listings;
CREATE TRIGGER trg_listings_updated_at
  BEFORE UPDATE ON listings
  FOR EACH ROW
  EXECUTE FUNCTION touch_updated_at();

-- ============================================================================
-- 4. ROW LEVEL SECURITY (RLS) HELPERS & POLICIES FOR EVERY TABLE
-- ============================================================================

CREATE OR REPLACE FUNCTION public.current_app_user_id()
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT id FROM public.users WHERE auth_user_id = auth.uid() AND deleted_at IS NULL LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.has_app_role(required_role text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_roles ur
    JOIN public.users u ON u.id = ur.user_id
    WHERE u.auth_user_id = auth.uid()
      AND u.suspended = false
      AND u.deleted_at IS NULL
      AND ur.role = required_role
  );
$$;

CREATE OR REPLACE FUNCTION public.is_active_member()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.memberships m
    JOIN public.users u ON u.id = m.user_id
    WHERE u.auth_user_id = auth.uid()
      AND u.suspended = false
      AND m.status IN ('ACTIVE', 'PAID')
      AND (m.renewal_date IS NULL OR m.renewal_date > now())
  );
$$;

-- Enable RLS on all exposed tables
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE lister_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE seller_verifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE verification_documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE cities ENABLE ROW LEVEL SECURITY;
ALTER TABLE localities ENABLE ROW LEVEL SECURITY;
ALTER TABLE listings ENABLE ROW LEVEL SECURITY;
ALTER TABLE listing_media ENABLE ROW LEVEL SECURITY;
ALTER TABLE property_amenities ENABLE ROW LEVEL SECURITY;
ALTER TABLE property_documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE listing_status_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE enquiries ENABLE ROW LEVEL SECURITY;
ALTER TABLE viewings ENABLE ROW LEVEL SECURITY;
ALTER TABLE saved_homes ENABLE ROW LEVEL SECURITY;
ALTER TABLE saved_searches ENABLE ROW LEVEL SECURITY;
ALTER TABLE memberships ENABLE ROW LEVEL SECURITY;
ALTER TABLE membership_applications ENABLE ROW LEVEL SECURITY;
ALTER TABLE private_access ENABLE ROW LEVEL SECURITY;
ALTER TABLE events ENABLE ROW LEVEL SECURITY;
ALTER TABLE rsvps ENABLE ROW LEVEL SECURITY;
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE notification_preferences ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_log ENABLE ROW LEVEL SECURITY;
ALTER TABLE consents ENABLE ROW LEVEL SECURITY;
ALTER TABLE sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE password_resets ENABLE ROW LEVEL SECURITY;
ALTER TABLE otp_challenges ENABLE ROW LEVEL SECURITY;
ALTER TABLE platform_settings ENABLE ROW LEVEL SECURITY;

-- Users & Profiles
DROP POLICY IF EXISTS users_self_or_admin_select ON users;
CREATE POLICY users_self_or_admin_select ON users FOR SELECT
  USING (id = public.current_app_user_id() OR public.has_app_role('admin'));

DROP POLICY IF EXISTS users_self_update ON users;
CREATE POLICY users_self_update ON users FOR UPDATE
  USING (id = public.current_app_user_id() OR public.has_app_role('admin'))
  WITH CHECK (id = public.current_app_user_id() OR public.has_app_role('admin'));

DROP POLICY IF EXISTS profiles_self_or_admin ON profiles;
CREATE POLICY profiles_self_or_admin ON profiles FOR ALL
  USING (id = public.current_app_user_id() OR public.has_app_role('admin'))
  WITH CHECK (id = public.current_app_user_id() OR public.has_app_role('admin'));

DROP POLICY IF EXISTS user_roles_self_or_admin ON user_roles;
CREATE POLICY user_roles_self_or_admin ON user_roles FOR SELECT
  USING (user_id = public.current_app_user_id() OR public.has_app_role('admin'));

DROP POLICY IF EXISTS user_roles_admin_write ON user_roles;
CREATE POLICY user_roles_admin_write ON user_roles FOR ALL
  USING (public.has_app_role('admin'))
  WITH CHECK (public.has_app_role('admin'));

-- Cities & Localities (Publicly readable, admin writable)
DROP POLICY IF EXISTS cities_public_read ON cities;
CREATE POLICY cities_public_read ON cities FOR SELECT USING (true);

DROP POLICY IF EXISTS cities_admin_write ON cities;
CREATE POLICY cities_admin_write ON cities FOR ALL
  USING (public.has_app_role('admin')) WITH CHECK (public.has_app_role('admin'));

DROP POLICY IF EXISTS localities_public_read ON localities;
CREATE POLICY localities_public_read ON localities FOR SELECT USING (true);

DROP POLICY IF EXISTS localities_admin_write ON localities;
CREATE POLICY localities_admin_write ON localities FOR ALL
  USING (public.has_app_role('admin')) WITH CHECK (public.has_app_role('admin'));

-- Lister profiles & verification documents (Never public)
DROP POLICY IF EXISTS lister_profiles_owner_or_admin ON lister_profiles;
CREATE POLICY lister_profiles_owner_or_admin ON lister_profiles FOR ALL
  USING (user_id = public.current_app_user_id() OR public.has_app_role('admin'))
  WITH CHECK (user_id = public.current_app_user_id() OR public.has_app_role('admin'));

DROP POLICY IF EXISTS seller_verifications_owner_or_admin ON seller_verifications;
CREATE POLICY seller_verifications_owner_or_admin ON seller_verifications FOR ALL
  USING (user_id = public.current_app_user_id() OR public.has_app_role('admin'))
  WITH CHECK (user_id = public.current_app_user_id() OR public.has_app_role('admin'));

DROP POLICY IF EXISTS verification_docs_owner_or_admin ON verification_documents;
CREATE POLICY verification_docs_owner_or_admin ON verification_documents FOR ALL
  USING (
    public.has_app_role('admin')
    OR EXISTS (
      SELECT 1 FROM lister_profiles lp
      WHERE lp.id = verification_documents.profile_id
        AND lp.user_id = public.current_app_user_id()
    )
  )
  WITH CHECK (
    public.has_app_role('admin')
    OR EXISTS (
      SELECT 1 FROM lister_profiles lp
      WHERE lp.id = verification_documents.profile_id
        AND lp.user_id = public.current_app_user_id()
    )
  );

-- Listings: Strict public vs private vs owner vs admin visibility
DROP POLICY IF EXISTS listings_select_policy ON listings;
CREATE POLICY listings_select_policy ON listings FOR SELECT
  USING (
    (status = 'live' AND visibility = 'public' AND deleted_at IS NULL)
    OR owner_id = public.current_app_user_id()
    OR public.has_app_role('admin')
    OR (
      status = 'live'
      AND visibility = 'private'
      AND deleted_at IS NULL
      AND public.is_active_member()
      AND EXISTS (
        SELECT 1
        FROM private_access pa
        JOIN memberships m ON m.id = pa.membership_id
        WHERE pa.listing_id = listings.id
          AND pa.status = 'granted'
          AND m.user_id = public.current_app_user_id()
      )
    )
  );

DROP POLICY IF EXISTS listings_lister_insert ON listings;
CREATE POLICY listings_lister_insert ON listings FOR INSERT
  WITH CHECK (
    owner_id = public.current_app_user_id()
    AND (public.has_app_role('lister') OR public.has_app_role('owner') OR public.has_app_role('broker') OR public.has_app_role('admin'))
    AND status = 'draft'
    AND price >= 50000000
  );

DROP POLICY IF EXISTS listings_owner_or_admin_update ON listings;
CREATE POLICY listings_owner_or_admin_update ON listings FOR UPDATE
  USING (owner_id = public.current_app_user_id() OR public.has_app_role('admin'))
  WITH CHECK (
    public.has_app_role('admin')
    OR (
      owner_id = public.current_app_user_id()
      AND status IN ('draft', 'in_review', 'withdrawn')
      AND price >= 50000000
    )
  );

-- Listing Media, Amenities, Documents, Status History
DROP POLICY IF EXISTS listing_media_select_policy ON listing_media;
CREATE POLICY listing_media_select_policy ON listing_media FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM listings l
      WHERE l.id = listing_media.listing_id
        AND (
          (l.status = 'live' AND l.visibility = 'public' AND l.deleted_at IS NULL)
          OR l.owner_id = public.current_app_user_id()
          OR public.has_app_role('admin')
        )
    )
  );

DROP POLICY IF EXISTS listing_media_owner_write ON listing_media;
CREATE POLICY listing_media_owner_write ON listing_media FOR ALL
  USING (
    public.has_app_role('admin')
    OR EXISTS (SELECT 1 FROM listings l WHERE l.id = listing_media.listing_id AND l.owner_id = public.current_app_user_id())
  )
  WITH CHECK (
    public.has_app_role('admin')
    OR EXISTS (SELECT 1 FROM listings l WHERE l.id = listing_media.listing_id AND l.owner_id = public.current_app_user_id())
  );

DROP POLICY IF EXISTS property_amenities_select ON property_amenities;
CREATE POLICY property_amenities_select ON property_amenities FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM listings l
      WHERE l.id = property_amenities.listing_id
        AND ((l.status = 'live' AND l.visibility = 'public') OR l.owner_id = public.current_app_user_id() OR public.has_app_role('admin'))
    )
  );

DROP POLICY IF EXISTS property_documents_owner_or_admin ON property_documents;
CREATE POLICY property_documents_owner_or_admin ON property_documents FOR ALL
  USING (uploaded_by = public.current_app_user_id() OR public.has_app_role('admin'))
  WITH CHECK (uploaded_by = public.current_app_user_id() OR public.has_app_role('admin'));

DROP POLICY IF EXISTS listing_status_history_owner_or_admin ON listing_status_history;
CREATE POLICY listing_status_history_owner_or_admin ON listing_status_history FOR SELECT
  USING (
    public.has_app_role('admin')
    OR EXISTS (SELECT 1 FROM listings l WHERE l.id = listing_status_history.listing_id AND l.owner_id = public.current_app_user_id())
  );

-- Enquiries & Viewings
DROP POLICY IF EXISTS enquiries_access ON enquiries;
CREATE POLICY enquiries_access ON enquiries FOR SELECT
  USING (
    buyer_id = public.current_app_user_id()
    OR lister_id = public.current_app_user_id()
    OR public.has_app_role('admin')
  );

DROP POLICY IF EXISTS enquiries_insert ON enquiries;
CREATE POLICY enquiries_insert ON enquiries FOR INSERT
  WITH CHECK (
    (buyer_id IS NULL OR buyer_id = public.current_app_user_id())
    AND EXISTS (SELECT 1 FROM listings l WHERE l.id = enquiries.listing_id AND l.status = 'live')
  );

DROP POLICY IF EXISTS enquiries_update ON enquiries;
CREATE POLICY enquiries_update ON enquiries FOR UPDATE
  USING (lister_id = public.current_app_user_id() OR public.has_app_role('admin'))
  WITH CHECK (lister_id = public.current_app_user_id() OR public.has_app_role('admin'));

DROP POLICY IF EXISTS viewings_access ON viewings;
CREATE POLICY viewings_access ON viewings FOR SELECT
  USING (
    buyer_id = public.current_app_user_id()
    OR lister_id = public.current_app_user_id()
    OR public.has_app_role('admin')
  );

DROP POLICY IF EXISTS viewings_insert ON viewings;
CREATE POLICY viewings_insert ON viewings FOR INSERT
  WITH CHECK (
    (buyer_id IS NULL OR buyer_id = public.current_app_user_id())
    AND EXISTS (SELECT 1 FROM listings l WHERE l.id = viewings.listing_id AND l.status = 'live')
  );

DROP POLICY IF EXISTS viewings_update ON viewings;
CREATE POLICY viewings_update ON viewings FOR UPDATE
  USING (
    buyer_id = public.current_app_user_id()
    OR lister_id = public.current_app_user_id()
    OR public.has_app_role('admin')
  )
  WITH CHECK (
    buyer_id = public.current_app_user_id()
    OR lister_id = public.current_app_user_id()
    OR public.has_app_role('admin')
  );

-- Saved Homes & Searches (Strictly owner-scoped)
DROP POLICY IF EXISTS saved_homes_self ON saved_homes;
CREATE POLICY saved_homes_self ON saved_homes FOR ALL
  USING (user_id = public.current_app_user_id())
  WITH CHECK (user_id = public.current_app_user_id());

DROP POLICY IF EXISTS saved_searches_self ON saved_searches;
CREATE POLICY saved_searches_self ON saved_searches FOR ALL
  USING (user_id = public.current_app_user_id())
  WITH CHECK (user_id = public.current_app_user_id());

-- Memberships, Applications, Private Access, Events & RSVPs
DROP POLICY IF EXISTS memberships_self_or_admin_read ON memberships;
CREATE POLICY memberships_self_or_admin_read ON memberships FOR SELECT
  USING (user_id = public.current_app_user_id() OR public.has_app_role('admin'));

DROP POLICY IF EXISTS memberships_admin_write ON memberships;
CREATE POLICY memberships_admin_write ON memberships FOR ALL
  USING (public.has_app_role('admin'))
  WITH CHECK (public.has_app_role('admin'));

DROP POLICY IF EXISTS membership_applications_self_or_admin ON membership_applications;
CREATE POLICY membership_applications_self_or_admin ON membership_applications FOR SELECT
  USING (user_id = public.current_app_user_id() OR public.has_app_role('admin'));

DROP POLICY IF EXISTS membership_applications_insert ON membership_applications;
CREATE POLICY membership_applications_insert ON membership_applications FOR INSERT
  WITH CHECK (user_id = public.current_app_user_id());

DROP POLICY IF EXISTS membership_applications_admin_update ON membership_applications;
CREATE POLICY membership_applications_admin_update ON membership_applications FOR UPDATE
  USING (public.has_app_role('admin')) WITH CHECK (public.has_app_role('admin'));

DROP POLICY IF EXISTS private_access_member_or_admin ON private_access;
CREATE POLICY private_access_member_or_admin ON private_access FOR SELECT
  USING (
    public.has_app_role('admin')
    OR EXISTS (SELECT 1 FROM memberships m WHERE m.id = private_access.membership_id AND m.user_id = public.current_app_user_id())
  );

DROP POLICY IF EXISTS private_access_admin_write ON private_access;
CREATE POLICY private_access_admin_write ON private_access FOR ALL
  USING (public.has_app_role('admin')) WITH CHECK (public.has_app_role('admin'));

DROP POLICY IF EXISTS events_member_or_admin ON events;
CREATE POLICY events_member_or_admin ON events FOR SELECT
  USING (public.is_active_member() OR public.has_app_role('admin'));

DROP POLICY IF EXISTS rsvps_self_or_admin ON rsvps;
CREATE POLICY rsvps_self_or_admin ON rsvps FOR ALL
  USING (user_id = public.current_app_user_id() OR public.has_app_role('admin'))
  WITH CHECK (user_id = public.current_app_user_id() OR public.has_app_role('admin'));

-- Notifications, Consents, Audit Log, Settings & Internal Auth tables
DROP POLICY IF EXISTS notifications_self_or_admin ON notifications;
CREATE POLICY notifications_self_or_admin ON notifications FOR ALL
  USING (user_id = public.current_app_user_id() OR public.has_app_role('admin'))
  WITH CHECK (user_id = public.current_app_user_id() OR public.has_app_role('admin'));

DROP POLICY IF EXISTS notification_preferences_self ON notification_preferences;
CREATE POLICY notification_preferences_self ON notification_preferences FOR ALL
  USING (user_id = public.current_app_user_id())
  WITH CHECK (user_id = public.current_app_user_id());

DROP POLICY IF EXISTS consents_self_or_admin ON consents;
CREATE POLICY consents_self_or_admin ON consents FOR SELECT
  USING (user_id = public.current_app_user_id() OR public.has_app_role('admin'));

DROP POLICY IF EXISTS consents_insert_self ON consents;
CREATE POLICY consents_insert_self ON consents FOR INSERT
  WITH CHECK (user_id = public.current_app_user_id());

DROP POLICY IF EXISTS audit_log_admin_read ON audit_log;
CREATE POLICY audit_log_admin_read ON audit_log FOR SELECT
  USING (public.has_app_role('admin'));

DROP POLICY IF EXISTS sessions_self_only ON sessions;
CREATE POLICY sessions_self_only ON sessions FOR SELECT
  USING (user_id = public.current_app_user_id() OR public.has_app_role('admin'));

DROP POLICY IF EXISTS password_resets_admin_deny ON password_resets;
CREATE POLICY password_resets_admin_deny ON password_resets FOR SELECT USING (false);

DROP POLICY IF EXISTS otp_challenges_deny ON otp_challenges;
CREATE POLICY otp_challenges_deny ON otp_challenges FOR SELECT USING (false);

DROP POLICY IF EXISTS platform_settings_admin_only ON platform_settings;
CREATE POLICY platform_settings_admin_only ON platform_settings FOR ALL
  USING (public.has_app_role('admin')) WITH CHECK (public.has_app_role('admin'));

-- ============================================================================
-- 5. SEED LAUNCH CITIES & LOCALITIES (IDEMPOTENT)
-- ============================================================================

INSERT INTO cities (name, slug, description, latitude, longitude) VALUES
  ('Gurugram', 'gurugram', 'Prime residential corridors across Golf Course Road, DLF Phases and Sohna Road.', 28.4595, 77.0266),
  ('Delhi', 'delhi', 'Established South and Central Delhi enclaves including Vasant Vihar, Jor Bagh and Amrita Shergill Marg.', 28.6139, 77.2090),
  ('Noida', 'noida', 'Low-density villa sectors and expressway penthouses across Sector 44, Sector 105 and Sector 128.', 28.5355, 77.3910)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO localities (city_id, name, slug, description)
SELECT c.id, l.name, l.slug, l.description
FROM cities c
JOIN (VALUES
  ('gurugram', 'Golf Course Road', 'golf-course-road', 'Ultra-prime residences and penthouses along Gurugram''s flagship corridor.'),
  ('gurugram', 'Sector 42', 'sector-42', 'Quiet tree-lined enclave adjacent to Golf Course Road.'),
  ('gurugram', 'DLF Phase 1', 'dlf-phase-1', 'Independent plots and luxury builder floors near Cyber City.'),
  ('delhi', 'Vasant Vihar', 'vasant-vihar', 'Diplomatic neighbourhood with grand independent bungalows and builder floors.'),
  ('delhi', 'Jor Bagh', 'jor-bagh', 'Historic residential enclave overlooking Safdarjung Tomb and Lodhi Gardens.'),
  ('noida', 'Sector 105', 'sector-105', 'Green low-density residential sector with independent villas.'),
  ('noida', 'Sector 44', 'sector-44', 'Established central Noida neighbourhood with spacious plots and villas.')
) AS l(city_slug, name, slug, description) ON c.slug = l.city_slug
ON CONFLICT (city_id, slug) DO NOTHING;

INSERT INTO platform_settings (key, value) VALUES
  ('min_price_inr', '50000000'::jsonb),
  ('launch_cities', '["Gurugram","Delhi","Noida"]'::jsonb),
  ('sla_response_hours', '2'::jsonb),
  ('min_listing_photos', '8'::jsonb)
ON CONFLICT (key) DO NOTHING;

COMMIT;

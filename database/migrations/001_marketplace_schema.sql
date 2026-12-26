-- LOCAL ONLY: incomplete migration; do not deploy.
-- Proposed initial schema. Reconcile with the target Supabase schema before applying.
-- No live database has been inspected or changed. Access policies are a separate prerequisite.
BEGIN;
CREATE TABLE users (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), name text NOT NULL, email text NOT NULL UNIQUE,
 phone text NOT NULL UNIQUE, email_verified_at timestamptz, phone_verified_at timestamptz,
 account_status text NOT NULL DEFAULT 'active', deletion_requested_at timestamptz,
 delete_after timestamptz, created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now(), deleted_at timestamptz
);
CREATE UNIQUE INDEX users_email_lower ON users(lower(email));
CREATE TABLE user_roles (
 user_id uuid REFERENCES users(id), role text CHECK(role IN ('buyer','owner','broker','member','admin')),
 PRIMARY KEY(user_id,role)
);
CREATE TABLE lister_profiles (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL UNIQUE REFERENCES users(id),
 kind text NOT NULL CHECK(kind IN ('owner','broker')), rera_number text,
 verification_status text NOT NULL DEFAULT 'pending', verified boolean NOT NULL DEFAULT false,
 reviewed_by uuid REFERENCES users(id), reviewed_at timestamptz, review_reason text,
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE cities (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), name text NOT NULL UNIQUE, slug text NOT NULL UNIQUE,
 description text, latitude numeric, longitude numeric
);
CREATE TABLE localities (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), city_id uuid NOT NULL REFERENCES cities(id),
 name text NOT NULL, slug text NOT NULL, description text, bounds jsonb, UNIQUE(city_id,slug), UNIQUE(id,city_id)
);
CREATE TABLE listings (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), owner_id uuid NOT NULL REFERENCES users(id),
 slug text NOT NULL UNIQUE, title text NOT NULL, description text NOT NULL, property_type text NOT NULL,
 city_id uuid NOT NULL REFERENCES cities(id), locality_id uuid NOT NULL,
 address text NOT NULL, latitude numeric CHECK(latitude BETWEEN -90 AND 90),
 longitude numeric CHECK(longitude BETWEEN -180 AND 180), price bigint NOT NULL CHECK(price >= 50000000),
 price_on_request boolean NOT NULL DEFAULT false, carpet_area numeric CHECK(carpet_area > 0),
 super_area numeric CHECK(super_area > 0), bedrooms integer CHECK(bedrooms >= 0),
 bathrooms integer CHECK(bathrooms >= 0), possession_status text, rera_id text, no_rera_reason text,
 amenities text[] NOT NULL DEFAULT '{}', status text NOT NULL DEFAULT 'draft'
 CHECK(status IN ('draft','in_review','live','changes_requested','rejected','sold','withdrawn')),
 visibility text NOT NULL DEFAULT 'public' CHECK(visibility IN ('public','private')),
 verified boolean NOT NULL DEFAULT false, created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now(),
 FOREIGN KEY(locality_id,city_id) REFERENCES localities(id,city_id)
);
CREATE INDEX listings_search ON listings(status,visibility,city_id,property_type,price);
CREATE INDEX listings_locality ON listings(locality_id);
CREATE INDEX listings_owner ON listings(owner_id);
CREATE INDEX listings_bedrooms ON listings(bedrooms);
CREATE TABLE listing_media (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), listing_id uuid NOT NULL REFERENCES listings(id),
 object_key text NOT NULL UNIQUE, file_name text NOT NULL, media_type text NOT NULL,
 sort_order integer NOT NULL DEFAULT 0, is_cover boolean NOT NULL DEFAULT false,
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX listing_one_cover ON listing_media(listing_id) WHERE is_cover;
CREATE INDEX listing_media_order ON listing_media(listing_id,sort_order);
CREATE TABLE verification_documents (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), profile_id uuid NOT NULL REFERENCES lister_profiles(id),
 object_key text NOT NULL UNIQUE, file_name text NOT NULL, media_type text NOT NULL,
 document_type text NOT NULL, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE listing_status_history (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), listing_id uuid NOT NULL REFERENCES listings(id),
 actor_id uuid REFERENCES users(id), old_status text, new_status text NOT NULL, reason text,
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE enquiries (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), buyer_id uuid REFERENCES users(id),
 listing_id uuid NOT NULL REFERENCES listings(id), lister_id uuid NOT NULL REFERENCES users(id),
 message text, buyer_budget bigint, buying_timeline text, status text NOT NULL DEFAULT 'new',
 created_at timestamptz NOT NULL DEFAULT now(), first_response_at timestamptz
);
CREATE INDEX enquiries_listing ON enquiries(listing_id);
CREATE INDEX enquiries_buyer ON enquiries(buyer_id);
CREATE TABLE viewings (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), buyer_id uuid REFERENCES users(id),
 listing_id uuid NOT NULL REFERENCES listings(id), lister_id uuid NOT NULL REFERENCES users(id),
 requested_at timestamptz, viewing_type text CHECK(viewing_type IN ('in_person','video')),
 status text NOT NULL DEFAULT 'requested' CHECK(status IN ('requested','confirmed','completed','cancelled')),
 created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX viewings_buyer ON viewings(buyer_id);
CREATE INDEX viewings_listing ON viewings(listing_id);
CREATE TABLE saved_homes (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL REFERENCES users(id),
 listing_id uuid NOT NULL REFERENCES listings(id), created_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(user_id,listing_id)
);
CREATE TABLE saved_searches (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL REFERENCES users(id),
 criteria jsonb NOT NULL, alert_frequency text NOT NULL DEFAULT 'daily', created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE memberships (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL REFERENCES users(id),
 tier text NOT NULL, status text NOT NULL, start_date timestamptz, renewal_date timestamptz,
 relationship_manager uuid REFERENCES users(id), payment_reference text UNIQUE
);
CREATE TABLE private_access (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), membership_id uuid NOT NULL REFERENCES memberships(id),
 listing_id uuid NOT NULL REFERENCES listings(id), status text NOT NULL DEFAULT 'pending',
 created_at timestamptz NOT NULL DEFAULT now(), UNIQUE(membership_id,listing_id)
);
CREATE TABLE events (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), title text NOT NULL, description text,
 details jsonb, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE rsvps (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), event_id uuid NOT NULL REFERENCES events(id),
 user_id uuid NOT NULL REFERENCES users(id), response text NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now(), UNIQUE(event_id,user_id)
);
CREATE TABLE audit_log (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), actor_id uuid REFERENCES users(id), action text NOT NULL,
 entity_type text NOT NULL, entity_id uuid, details jsonb, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX audit_log_time ON audit_log(created_at);
CREATE TABLE consents (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL REFERENCES users(id),
 consent_type text NOT NULL, version text NOT NULL, agreed boolean NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now()
);
COMMIT;
